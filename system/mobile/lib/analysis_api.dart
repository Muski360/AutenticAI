import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

const maxText = 20000;
const maxImageBytes = 5 * 1024 * 1024;
const historyPageSize = 20;

enum AnalysisEffort {
  leve('Leve'),
  medio('Médio'),
  alto('Alto'),
  ultra('Ultra');

  const AnalysisEffort(this.label);
  final String label;
}

typedef AccountPlan = ({
  bool plus,
  int? dailyLimit,
  List<AnalysisEffort> efforts,
  bool demoCheckout,
  String? activatedOn,
  String? renewsOn,
});
typedef AccountUsage = ({int today, int month, int total});

typedef AnalysisSummary = ({String id, String text});
typedef AnalysisClaim = ({
  String text,
  String classification,
  String? basis,
  String explanation,
  List<int> references,
});
typedef AnalysisSource = ({String title, String url});
typedef AiEvidence = ({
  String criterion,
  String signal,
  String excerpt,
  String explanation,
});
typedef AiAssessment = ({
  String? status,
  int? score,
  String conclusion,
  List<AiEvidence> evidence,
});
typedef AnalysisReport = ({
  String id,
  String? text,
  String? aiSignals,
  AiAssessment? aiAssessment,
  String? limitation,
  List<AnalysisClaim> claims,
  List<AnalysisSource> sources,
});

class ApiError implements Exception {
  const ApiError(this.message);
  final String message;
}

class AnalysisInput {
  const AnalysisInput.text(this.text) : bytes = null, mime = null;
  AnalysisInput.image(Uint8List image)
    : bytes = image,
      text = null,
      mime = imageMime(image);
  final String? text;
  final Uint8List? bytes;
  final String? mime;
}

String imageMime(Uint8List bytes) {
  if (bytes.length > maxImageBytes) {
    throw const ApiError('O print deve ter até 5 MiB.');
  }
  bool matches(List<int> signature, [int offset = 0]) {
    if (bytes.length < offset + signature.length) return false;
    for (var i = 0; i < signature.length; i++) {
      if (bytes[offset + i] != signature[i]) return false;
    }
    return true;
  }

  if (matches([137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (matches([255, 216, 255])) return 'image/jpeg';
  if (matches([82, 73, 70, 70]) && matches([87, 69, 66, 80], 8)) {
    return 'image/webp';
  }
  throw const ApiError('Selecione um print válido em PNG, JPEG ou WebP.');
}

class AnalysisApi {
  AnalysisApi(this.base, this.token, {http.Client? client})
    : _client = client ?? http.Client();
  final Uri base;
  final String? Function() token;
  final http.Client _client;

  Future<AnalysisReport> analyze(
    AnalysisInput input, {
    AnalysisEffort effort = AnalysisEffort.leve,
  }) async {
    final endpoint = base.resolve('/analises');
    if (input.bytes case final Uint8List bytes) {
      final file = http.MultipartFile.fromBytes(
        'imagem',
        bytes,
        filename: 'print.${input.mime!.split('/').last}',
        contentType: MediaType.parse(input.mime!),
      );
      final request = http.MultipartRequest('POST', endpoint)
        ..fields['esforco'] = effort.name
        ..files.add(file);
      return _readReport(await _send(request));
    }
    final request = http.Request('POST', endpoint)
      ..headers['content-type'] = 'application/json; charset=utf-8'
      ..body = jsonEncode({'texto': input.text, 'esforco': effort.name});
    return _readReport(await _send(request));
  }

  Future<AccountPlan> plan() async =>
      _readPlan(await _send(http.Request('GET', base.resolve('/conta/plano'))));

  Future<AccountPlan> activateDemoPlus() async => _readPlan(
    await _send(
      http.Request('POST', base.resolve('/conta/plano/plus-demonstrativo')),
    ),
  );

  Future<AccountUsage> usage() async {
    final data = await _send(
      http.Request('GET', base.resolve('/conta/utilizacao')),
    );
    if (data case {
      'hoje': final int today,
      'mes': final int month,
      'total': final int total,
    }) {
      return (today: today, month: month, total: total);
    }
    throw _invalidResponse;
  }

  Future<List<AnalysisSummary>> history(int offset) async {
    final result = await _send(
      http.Request('GET', base.resolve('/analises?offset=$offset')),
    );
    if (result is! List) throw _invalidResponse;
    return result
        .map(
          (item) => switch (item) {
            {'id': final String id, 'texto_analisado': final String text} => (
              id: id,
              text: text,
            ),
            _ => throw _invalidResponse,
          },
        )
        .toList();
  }

  Future<AnalysisReport> detail(String id) async => _readReport(
    await _send(
      http.Request('GET', base.resolve('/analises/${Uri.encodeComponent(id)}')),
    ),
  );

  Future<void> delete(String id) async {
    await _send(
      http.Request(
        'DELETE',
        base.resolve('/analises/${Uri.encodeComponent(id)}'),
      ),
    );
  }

  Future<Object?> _send(http.BaseRequest request) async {
    final accessToken = token();
    if (accessToken == null) {
      throw const ApiError('Entre com sua conta para continuar.');
    }
    request.headers['authorization'] = 'Bearer $accessToken';
    request.followRedirects = false;
    // O prazo da análise inclui os provedores e a reserva, gravação ou estorno.
    final timeout = Duration(
      seconds: request.method == 'POST'
          ? (request.url.path == '/analises' ? 310 : 135)
          : 25,
    );
    final response = await _client
        .send(request)
        .then(http.Response.fromStream)
        .timeout(timeout);
    if (response.statusCode == 204) return null;
    if (response.statusCode == 401) {
      throw const ApiError('Sua sessão expirou. Saia e entre novamente.');
    }
    final ok = response.statusCode >= 200 && response.statusCode < 300;
    const requestFailed = ApiError('Não foi possível concluir a solicitação.');
    Object? data;
    try {
      data = jsonDecode(utf8.decode(response.bodyBytes));
    } on FormatException {
      throw ok ? _invalidResponse : requestFailed;
    }
    if (ok) return data;
    if (data case {'erro': final String message}) throw ApiError(message);
    throw requestFailed;
  }

  void close() => _client.close();
}

const _invalidResponse = ApiError('A API retornou uma resposta inválida.');

AccountPlan _readPlan(Object? data) {
  if (data case {
    'plano': final String plan,
    'limite_diario': final int? dailyLimit,
    'esforcos': final List efforts,
    'checkout_demonstrativo': final bool demoCheckout,
  } when plan == 'gratuito' || plan == 'plus') {
    return (
      plus: plan == 'plus',
      dailyLimit: dailyLimit,
      efforts: AnalysisEffort.values
          .where((level) => efforts.contains(level.name))
          .toList(),
      demoCheckout: demoCheckout,
      activatedOn: _optionalText(data['ativado_em']),
      renewsOn: _optionalText(data['proxima_renovacao']),
    );
  }
  throw _invalidResponse;
}

AnalysisReport _readReport(Object? data) {
  if (data case {
    'id': final String id,
    'afirmacoes': final List claims,
    'fontes': final List sources,
  }) {
    return (
      id: id,
      text: _optionalText(data['texto_analisado']),
      aiSignals: _optionalText(data['indicios_ia']),
      aiAssessment: _readAiAssessment(data['analise_ia']),
      limitation: _optionalText(data['limitacao']),
      claims: claims
          .map(
            (claim) => switch (claim) {
              final Map item &&
                  {
                    'texto': final String text,
                    'classificacao': final String classification,
                    'justificativa': final String explanation,
                    'fontes': final List references,
                  } =>
                (
                  text: text,
                  classification: classification,
                  basis: _optionalText(item['fundamentacao']),
                  explanation: explanation,
                  references: references.whereType<int>().toList(),
                ),
              _ => throw _invalidResponse,
            },
          )
          .toList(),
      sources: sources
          .map(
            (source) => switch (source) {
              {'titulo': final String title, 'url': final String url} => (
                title: title,
                url: url,
              ),
              _ => throw _invalidResponse,
            },
          )
          .toList(),
    );
  }
  throw _invalidResponse;
}

String? _optionalText(Object? value) => value is String ? value : null;

AiAssessment? _readAiAssessment(Object? data) {
  if (data == null) return null;
  if (data case {
    'pontuacao': final int? score,
    'conclusao': final String conclusion,
    'evidencias': final List evidence,
  }) {
    return (
      status: _optionalText(data['status']),
      score: score,
      conclusion: conclusion,
      evidence: evidence
          .map(
            (item) => switch (item) {
              {
                'criterio': final String criterion,
                'sinal': final String signal,
                'trecho': final String excerpt,
                'explicacao': final String explanation,
              } =>
                (
                  criterion: criterion,
                  signal: signal,
                  excerpt: excerpt,
                  explanation: explanation,
                ),
              _ => throw _invalidResponse,
            },
          )
          .toList(),
    );
  }
  throw _invalidResponse;
}
