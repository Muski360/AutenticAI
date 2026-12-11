import 'dart:convert';

import 'package:autenticai/analysis_api.dart';
import 'package:autenticai/identity.dart';
import 'package:autenticai/main.dart';
import 'package:autenticai/report_view.dart';
import 'package:autenticai/settings.dart';
import 'package:autenticai/workspace.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

final png = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aNA8AAAAASUVORK5CYII=',
);

Widget workspace(http.Client client, {bool confirm = true}) => MaterialApp(
  theme: investigationTheme(),
  home: Scaffold(
    body: Workspace(
      api: Uri.parse('https://example.test'),
      accessToken: () => 'test-token',
      confirmBeforeSending: confirm,
      client: client,
    ),
  ),
);

http.Response planResponse({bool plus = false, bool demo = true}) =>
    http.Response(
      jsonEncode({
        'plano': plus ? 'plus' : 'gratuito',
        'limite_diario': plus ? null : 3,
        'esforcos': plus
            ? AnalysisEffort.values.map((level) => level.name).toList()
            : ['leve'],
        'checkout_demonstrativo': demo,
      }),
      200,
    );

void main() {
  testWidgets('Mostra indícios estruturados em análise nova e histórico', (
    tester,
  ) async {
    final payload = {
      'id': 'test',
      'afirmacoes': [
        {
          'texto': 'A Terra orbita o Sol.',
          'classificacao': 'sustentada',
          'fundamentacao': 'conhecimento_modelo',
          'justificativa': 'A órbita da Terra é heliocêntrica.',
          'fontes': [],
        },
        {
          'texto': 'Ottawa é a capital do Canadá.',
          'classificacao': 'sustentada',
          'fundamentacao': 'fontes',
          'justificativa': 'A fonte confirma a capital.',
          'fontes': [1],
        },
        {
          'texto': 'Afirmação específica sem evidência.',
          'classificacao': 'inconclusiva',
          'justificativa': 'A informação não pôde ser confirmada.',
          'fontes': [],
        },
      ],
      'fontes': [
        {'titulo': 'Fonte do exemplo', 'url': 'https://example.test'},
      ],
      'indicios_ia': 'Resumo antigo',
      'analise_ia': {
        'status': 'avaliada',
        'pontuacao': 75,
        'conclusao': 'Conclusão atual',
        'evidencias': [
          {
            'criterio': 'estrutura',
            'sinal': 'ia',
            'trecho': 'Trecho A',
            'explicacao': 'Explicação A',
          },
          {
            'criterio': 'naturalidade',
            'sinal': 'humano',
            'trecho': 'Trecho B',
            'explicacao': 'Explicação B',
          },
        ],
      },
    };
    final api = AnalysisApi(
      Uri.parse('https://example.test'),
      () => 'token',
      client: MockClient(
        (request) async => http.Response(
          jsonEncode(payload),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        ),
      ),
    );
    addTearDown(api.close);
    for (final report in [
      await api.analyze(const AnalysisInput.text('Texto')),
      await api.detail('test'),
    ]) {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(child: ReportView(report: report)),
          ),
        ),
      );
      expect(find.text('Conclusão atual'), findsOneWidget);
      expect(find.text('Pontuação heurística: 75%'), findsOneWidget);
      expect(find.text('Fundamentada em fontes'), findsOneWidget);
      expect(
        find.text('Conhecimento do modelo · sem confirmação externa'),
        findsOneWidget,
      );
      expect(find.text('Inconclusiva'), findsOneWidget);
      expect(find.text('Estrutura'), findsOneWidget);
      expect(find.text('“Trecho A”'), findsOneWidget);
      expect(find.text('Explicação B'), findsOneWidget);
      expect(find.text('Resumo antigo'), findsNothing);
    }

    payload['analise_ia'] = {
      'status': 'indisponivel',
      'pontuacao': null,
      'conclusao': 'O provedor está temporariamente indisponível.',
      'evidencias': [],
    };
    final partial = await api.detail('test');
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(child: ReportView(report: partial)),
        ),
      ),
    );
    expect(find.text('Falha técnica na avaliação de indícios'), findsOneWidget);
    expect(find.byType(LinearProgressIndicator), findsNothing);
    expect(find.text('Fundamentada em fontes'), findsOneWidget);
  });

  testWidgets('Mantém resumo antigo e informa falha ao abrir uma fonte', (
    tester,
  ) async {
    const launcher = MethodChannel('plugins.flutter.io/url_launcher');
    final messenger = tester.binding.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(launcher, (call) async {
      expect(call.method, 'launch');
      expect(call.arguments['url'], 'https://example.test');
      return false;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(launcher, null));
    final api = AnalysisApi(
      Uri.parse('https://example.test'),
      () => 'token',
      client: MockClient(
        (request) async => http.Response(
          jsonEncode({
            'id': 'old',
            'afirmacoes': [],
            'fontes': [
              {'titulo': 'Fonte do exemplo', 'url': 'https://example.test'},
            ],
            'indicios_ia': 'Resumo antigo',
          }),
          200,
        ),
      ),
    );
    addTearDown(api.close);
    final report = await api.detail('old');
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(child: ReportView(report: report)),
        ),
      ),
    );
    expect(find.text('Resumo antigo'), findsOneWidget);
    expect(find.byType(LinearProgressIndicator), findsNothing);
    await tester.tap(find.widgetWithText(TextButton, '1. Fonte do exemplo'));
    await tester.pump();
    expect(find.text('Não foi possível abrir a fonte.'), findsOneWidget);
  });

  testWidgets('Consulta o plano apenas na primeira seção que precisa dele', (
    tester,
  ) async {
    var requests = 0;
    final auth = GoTrueClient(autoRefreshToken: false);
    addTearDown(auth.dispose);
    final api = AnalysisApi(
      Uri.parse('https://example.test'),
      () => 'token',
      client: MockClient((request) async {
        expect(request.url.path, '/conta/plano');
        requests++;
        return planResponse();
      }),
    );
    addTearDown(api.close);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SettingsDialog(
            auth: auth,
            api: api,
            user: const User(
              id: 'fixture',
              appMetadata: {},
              userMetadata: {},
              aud: 'authenticated',
              createdAt: '2026-12-03',
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(requests, 0);
    for (final label in ['Conta', 'Faturamento']) {
      await tester.tap(find.widgetWithText(ChoiceChip, label));
      await tester.pumpAndSettle();
      expect(requests, 1);
      expect(find.text('Gratuito'), findsOneWidget);
    }
  });

  testWidgets('Exibe o nome do AutenticAI ao abrir o app', (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 640);
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final semantics = tester.ensureSemantics();
    try {
      await tester.pumpWidget(const AutenticAIApp());
      expect(find.bySemanticsLabel('AutenticAI'), findsOneWidget);
    } finally {
      semantics.dispose();
    }
  });

  testWidgets(
    'Cancela o texto sem envio e conserva a prévia quando a API falha',
    (tester) async {
      var calls = 0;
      await tester.pumpWidget(
        workspace(
          MockClient((request) async {
            if (request.url.path == '/conta/plano') return planResponse();
            calls++;
            expect(request.method, 'POST');
            expect(request.headers['authorization'], 'Bearer test-token');
            expect(jsonDecode(request.body), {
              'texto': 'Brasília é a capital do Brasil.',
              'esforco': 'leve',
            });
            return http.Response(
              '{"erro":"Cota indisponível."}',
              429,
              headers: {'content-type': 'application/json; charset=utf-8'},
            );
          }),
        ),
      );
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byType(TextField),
        'Brasília é a capital do Brasil.',
      );
      await tester.tap(find.text('Revisar texto'));
      await tester.pumpAndSettle();
      expect(find.text('Revise o conteúdo'), findsOneWidget);
      expect(calls, 0);
      await tester.tap(find.text('Cancelar prévia'));
      await tester.pumpAndSettle();
      expect(calls, 0);
      await tester.tap(find.text('Revisar texto'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Confirmar envio'));
      await tester.pumpAndSettle();
      expect(calls, 1);
      expect(find.text('Cota indisponível.'), findsOneWidget);
      expect(find.text('Revise o conteúdo'), findsOneWidget);
    },
  );

  testWidgets(
    'Print escolhido e captura nativa exigem confirmação antes do multipart',
    (tester) async {
      final messenger =
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      Map<String, Object>? capture = {'image': png};
      messenger.setMockMethodCallHandler(
        android,
        (call) async => switch (call.method) {
          'overlayStatus' => {'allowed': true, 'active': false},
          'pickImage' => png,
          'takeCapture' => (() {
            final pending = capture;
            capture = null;
            return pending;
          })(),
          _ => null,
        },
      );
      addTearDown(() => messenger.setMockMethodCallHandler(android, null));
      var posts = 0;
      await tester.pumpWidget(
        workspace(
          MockClient((request) async {
            if (request.url.path == '/conta/plano') return planResponse();
            posts++;
            expect(request.method, 'POST');
            expect(
              request.headers['content-type'],
              startsWith('multipart/form-data'),
            );
            expect(
              latin1.decode(request.bodyBytes),
              contains('name="imagem"; filename="print.png"'),
            );
            expect(latin1.decode(request.bodyBytes), contains('leve'));
            return http.Response(
              jsonEncode({
                'id': 'test',
                'texto_analisado': 'Exemplo',
                'afirmacoes': [],
                'fontes': [
                  {'titulo': 'Fonte do exemplo', 'url': 'https://example.test'},
                ],
              }),
              201,
            );
          }),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Revise o conteúdo'), findsOneWidget);
      expect(posts, 0);
      await tester.tap(find.text('Cancelar prévia'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Escolher print'));
      await tester.pumpAndSettle();
      expect(find.text('Revise o conteúdo'), findsOneWidget);
      expect(posts, 0);
      await tester.tap(find.text('Confirmar envio'));
      await tester.pumpAndSettle();
      expect(posts, 1);
      await tester.scrollUntilVisible(
        find.text('Nenhuma afirmação verificável foi identificada.'),
        100,
        scrollable: find
            .descendant(
              of: find.byType(ListView),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      expect(find.text('Resultado'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('1. Fonte do exemplo'),
        100,
        scrollable: find
            .descendant(
              of: find.byType(ListView),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('Envio direto preserva a confirmação da captura nativa', (
    tester,
  ) async {
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    Map<String, Object>? capture;
    messenger.setMockMethodCallHandler(android, (call) async {
      if (call.method == 'takeCapture') {
        final pending = capture;
        capture = null;
        return pending;
      }
      return call.method == 'pickImage' ? png : null;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(android, null));
    final posts = <http.Request>[];
    await tester.pumpWidget(
      workspace(
        MockClient((request) async {
          expect(request.followRedirects, isFalse);
          if (request.url.path == '/conta/plano') return planResponse();
          expect(request.method, 'POST');
          posts.add(request);
          return http.Response(
            '{"id":"teste","afirmacoes":[],"fontes":[]}',
            201,
          );
        }),
        confirm: false,
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Planos'));
    await tester.pumpAndSettle();
    expect(find.text('Planos do AutenticAI'), findsOneWidget);
    capture = {'image': png};
    await messenger.handlePlatformMessage(
      android.name,
      android.codec.encodeMethodCall(const MethodCall('captureReady')),
      (_) {},
    );
    await tester.pumpAndSettle();
    expect(find.text('Planos do AutenticAI'), findsNothing);
    expect(find.text('Confirmar envio'), findsOneWidget);
    expect(posts, isEmpty);
    await tester.tap(find.text('Cancelar prévia'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Um texto.');
    await tester.tap(find.text('Enviar texto'));
    await tester.pumpAndSettle();
    expect(jsonDecode(posts.single.body)['texto'], 'Um texto.');
    expect(find.text('Confirmar envio'), findsNothing);
    await tester.tap(find.text('Escolher print'));
    await tester.pumpAndSettle();
    expect(posts, hasLength(1));
    final send = find.text('Enviar print');
    await tester.ensureVisible(send);
    await tester.tap(send);
    await tester.pumpAndSettle();
    expect(posts, hasLength(2));
    expect(
      posts.last.headers['content-type'],
      startsWith('multipart/form-data'),
    );
  });

  testWidgets('Bloqueia Ultra no Gratuito e libera após o PIX demonstrativo', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 820);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    var upgrades = 0;
    var analyses = 0;
    await tester.pumpWidget(
      workspace(
        MockClient((request) async {
          expect(request.headers['authorization'], 'Bearer test-token');
          switch (request.url.path) {
            case '/conta/plano':
              return planResponse();
            case '/conta/plano/plus-demonstrativo':
              expect(request.method, 'POST');
              upgrades++;
              return planResponse(plus: true);
            case '/analises':
              expect(jsonDecode(request.body), {
                'texto': 'Texto de teste.',
                'esforco': 'medio',
              });
              analyses++;
              return http.Response(
                '{"id":"teste","afirmacoes":[],"fontes":[]}',
                201,
              );
            default:
              fail('Rota inesperada ${request.url.path}');
          }
        }),
      ),
    );
    await tester.pumpAndSettle();

    Future<void> tap(Finder target) async {
      await tester.ensureVisible(target);
      await tester.tap(target);
      await tester.pumpAndSettle();
    }

    await tap(find.byTooltip('Nível de esforço'));
    await tap(find.text('Ultra'));
    expect(find.text('Você precisa do plano pago para isso.'), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(
            find.widgetWithText(FilledButton, 'Revisar texto'),
          )
          .onPressed,
      isNull,
    );
    await tap(find.text('Ver planos'));
    expect(find.text('Plano atual'), findsOneWidget);
    final upgrade = find.text('Simular upgrade');
    await tester.scrollUntilVisible(upgrade, 140);
    await tap(upgrade);
    expect(find.text('Checkout demonstrativo'), findsOneWidget);
    expect(find.text('Continuar'), findsNothing);
    expect(
      tester
          .widget<OutlinedButton>(
            find.widgetWithText(OutlinedButton, 'Cartão de crédito'),
          )
          .onPressed,
      isNull,
    );
    await tap(find.text('PIX'));
    expect(find.byType(Image), findsOneWidget);
    expect(upgrades, 0);
    final continueButton = find.text('Continuar');
    await tester.scrollUntilVisible(continueButton, 140);
    await tap(continueButton);
    expect(upgrades, 1);
    expect(find.text('PLUS'), findsOneWidget);
    expect(find.text('Esforço demonstrativo, usa o Leve'), findsOneWidget);
    await tap(find.byTooltip('Nível de esforço'));
    await tap(find.text('Médio'));
    expect(find.text('Análise textual com Gemini'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Texto de teste.');
    await tap(find.text('Revisar texto'));
    await tap(find.text('Confirmar envio'));
    expect(analyses, 1);
    expect(tester.takeException(), isNull);
  });

  test('Recusa print inválido e acima do limite', () {
    expect(() => imageMime(Uint8List(8)), throwsA(isA<ApiError>()));
    expect(
      () => imageMime(Uint8List(maxImageBytes + 1)),
      throwsA(isA<ApiError>()),
    );
    expect(imageMime(png), 'image/png');
  });

  test('Rejeita registros inválidos antes de renderizar o histórico', () async {
    final api = AnalysisApi(
      Uri.parse('https://example.test'),
      () => 'test-token',
      client: MockClient((_) async => http.Response('[{"id":"test"}]', 200)),
    );
    addTearDown(api.close);
    await expectLater(api.history(0), throwsA(isA<ApiError>()));
  });
}
