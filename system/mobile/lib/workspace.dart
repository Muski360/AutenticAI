import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';

import 'analysis_api.dart';
import 'identity.dart';
import 'plans.dart';
import 'report_view.dart';
import 'settings.dart';

const android = MethodChannel('autenticai/android');

class Workspace extends StatefulWidget {
  const Workspace({
    super.key,
    required this.api,
    required this.accessToken,
    this.confirmBeforeSending = true,
    this.client,
  });
  final Uri api;
  final String? Function() accessToken;
  final bool confirmBeforeSending;
  final http.Client? client;

  @override
  WorkspaceState createState() => WorkspaceState();
}

class WorkspaceState extends State<Workspace> {
  final _text = TextEditingController();
  final _scroll = ScrollController();
  late final _api = AnalysisApi(
    widget.api,
    widget.accessToken,
    client: widget.client,
  );
  late final _lifecycle = AppLifecycleListener(
    onResume: () {
      unawaited(_syncAndroid());
      unawaited(_loadPlan());
    },
  );
  AccountPlan? _plan;
  bool _planLoading = false;
  bool _showPlans = false;
  AnalysisEffort _effort = AnalysisEffort.leve;
  bool _allowed = false;
  bool _overlay = false;
  AnalysisInput? _preview;
  AnalysisInput? _pickedImage;
  AnalysisReport? _report;
  List<AnalysisSummary>? _history;
  int _offset = 0;
  String? _busy;
  String? _error;
  String? _notice;

  bool get _canAnalyze =>
      _effort == AnalysisEffort.leve ||
      _plan?.efforts.contains(_effort) == true;

  @override
  void initState() {
    super.initState();
    _lifecycle;
    android.setMethodCallHandler((call) async {
      if (call.method == 'captureReady') await _syncAndroid();
      if (call.method == 'overlayChanged' && mounted) {
        setState(() => _overlay = call.arguments == true);
      }
    });
    unawaited(_syncAndroid());
    unawaited(_loadPlan());
  }

  Future<void> _loadPlan() async {
    if (_planLoading) return;
    final previous = _plan;
    setState(() => _planLoading = true);
    try {
      final plan = await _api.plan();
      if (mounted && identical(previous, _plan)) setState(() => _plan = plan);
    } on Exception {
      // O envio Leve continua disponível e passa pela validação do Worker.
    } finally {
      if (mounted) setState(() => _planLoading = false);
    }
  }

  Future<void> _syncAndroid() async {
    try {
      final status = await android.invokeMapMethod<String, bool>(
        'overlayStatus',
      );
      if (!mounted) return;
      setState(() {
        _allowed = status?['allowed'] ?? false;
        _overlay = status?['active'] ?? false;
      });
      final capture = await android.invokeMapMethod<String, Object>(
        'takeCapture',
      );
      if (!mounted || capture == null) return;
      setState(() {
        if (capture['error'] case final String error) {
          _error = error;
        } else if (capture['image'] case final Uint8List image) {
          _preview = AnalysisInput.image(image);
          _error = null;
          _notice = null;
        }
        _showPlans = false;
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && _scroll.hasClients) _scroll.jumpTo(0);
      });
    } on MissingPluginException {
      // O canal está disponível na aplicação Android.
    } on PlatformException catch (error) {
      if (mounted) {
        setState(
          () =>
              _error = error.message ?? 'Não foi possível consultar a captura.',
        );
      }
    } on ApiError catch (error) {
      if (mounted) setState(() => _error = error.message);
    }
  }

  Future<void> _run(String progress, Future<void> Function() action) async {
    if (_busy != null) return;
    setState(() {
      _busy = progress;
      _error = null;
      _notice = null;
    });
    try {
      await action();
    } catch (error) {
      if (!mounted) return;
      setState(
        () => _error = switch (error) {
          ApiError() => error.message,
          PlatformException() =>
            error.message ?? 'O Android não concluiu esta ação.',
          TimeoutException() =>
            'A solicitação demorou demais. Tente novamente.',
          http.ClientException() =>
            'Não foi possível conectar à API. Verifique a conexão.',
          _ => 'Não foi possível concluir esta ação.',
        },
      );
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  void _sendText() {
    final value = _text.text.trim();
    if (value.isEmpty || value.length > maxText) {
      setState(() {
        _notice = null;
        _error = 'Digite um texto de 1 a 20.000 caracteres.';
      });
      return;
    }
    _sendOrReview(AnalysisInput.text(value));
  }

  void _sendOrReview(AnalysisInput input) {
    if (widget.confirmBeforeSending) {
      setState(() {
        _notice = null;
        _error = null;
        _preview = input;
      });
    } else {
      unawaited(_submit(input));
    }
  }

  Future<void> _pickImage() => _run('Abrindo seletor…', () async {
    final bytes = await android.invokeMethod<Uint8List>('pickImage');
    if (mounted && bytes != null) {
      final input = AnalysisInput.image(bytes);
      setState(() {
        _pickedImage = widget.confirmBeforeSending ? null : input;
        if (widget.confirmBeforeSending) _preview = input;
      });
    }
  });

  Future<void> _toggleOverlay() => _run('Alterando botão flutuante…', () async {
    if (!_allowed) {
      await android.invokeMethod<void>('overlaySettings');
      return;
    }
    await android.invokeMethod<void>(_overlay ? 'stopOverlay' : 'startOverlay');
  });

  Future<void> _submit(AnalysisInput input) =>
      _run('Analisando conteúdo…', () async {
        final report = await _api.analyze(input, effort: _effort);
        if (!mounted) return;
        setState(() {
          if (identical(_preview, input)) _preview = null;
          if (identical(_pickedImage, input)) _pickedImage = null;
          if (input.text != null) _text.clear();
          _report = report;
          _history = null;
        });
      });

  Future<void> openSettings(GoTrueClient auth, User user) async {
    FocusScope.of(context).unfocus();
    final manage = await showDialog<bool>(
      context: context,
      builder: (_) => SettingsDialog(auth: auth, user: user, api: _api),
    );
    if (mounted && manage == true) _openPlans();
  }

  Future<void> _loadHistory(int offset) =>
      _run('Carregando histórico…', () async {
        final rows = await _api.history(offset);
        if (mounted) {
          setState(() {
            _history = rows;
            _offset = offset;
          });
        }
      });

  Future<void> _delete(String id) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Excluir análise?'),
        content: const Text('O relatório será removido do seu histórico.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            style: FilledButton.styleFrom(backgroundColor: danger),
            child: const Text('Confirmar exclusão'),
          ),
        ],
      ),
    );
    if (!mounted || confirmed != true) return;
    await _run('Excluindo análise…', () async {
      await _api.delete(id);
      if (!mounted) return;
      setState(() {
        _history?.removeWhere((row) => row.id == id);
        if (_report?.id == id) _report = null;
        _notice = 'Análise excluída.';
      });
    });
  }

  @override
  void dispose() {
    android.setMethodCallHandler(null);
    _lifecycle.dispose();
    _scroll.dispose();
    _text.dispose();
    _api.close();
    super.dispose();
  }

  void _openPlans() {
    FocusScope.of(context).unfocus();
    setState(() => _showPlans = true);
    if (_plan == null) unawaited(_loadPlan());
  }

  Future<void> _activatePlus() async {
    final plan = await _api.activateDemoPlus();
    if (!mounted) return;
    setState(() {
      _plan = plan;
      _showPlans = false;
    });
  }

  Widget _effortControl(bool enabled) {
    const ultra = Color(0xFF68409B);
    final color = _effort == AnalysisEffort.ultra ? ultra : blue;
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 8,
      children: [
        PopupMenuButton<AnalysisEffort>(
          enabled: enabled,
          tooltip: 'Nível de esforço',
          initialValue: _effort,
          onSelected: (level) => setState(() => _effort = level),
          itemBuilder: (_) => [
            for (final level in AnalysisEffort.values)
              PopupMenuItem(
                value: level,
                child: Text(
                  level.label,
                  style: TextStyle(
                    color: level == AnalysisEffort.ultra ? ultra : ink,
                  ),
                ),
              ),
          ],
          child: AnimatedContainer(
            duration: MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : const Duration(milliseconds: 180),
            constraints: const BoxConstraints(minHeight: 48),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              color: _effort == AnalysisEffort.ultra
                  ? const Color(0xFFF2EAF8)
                  : surface,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: color),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.speed, color: color, size: 18),
                const SizedBox(width: 6),
                Text(
                  _effort.label,
                  semanticsLabel: 'Nível de esforço. ${_effort.label}',
                  style: TextStyle(color: color),
                ),
                Icon(Icons.expand_more, color: color, size: 18),
              ],
            ),
          ),
        ),
        if (_effort != AnalysisEffort.leve)
          Semantics(
            liveRegion: true,
            child: Text(
              _canAnalyze
                  ? (_effort == AnalysisEffort.medio
                        ? 'Análise textual com Gemini'
                        : 'Esforço demonstrativo, usa o Leve')
                  : _plan != null
                  ? 'Você precisa do plano pago para isso.'
                  : _planLoading
                  ? 'Consultando seu plano…'
                  : 'Não foi possível consultar seu plano.',
              style: const TextStyle(color: muted, fontSize: 14),
            ),
          ),
        if (_effort != AnalysisEffort.leve && !_canAnalyze)
          TextButton(
            onPressed: enabled ? _openPlans : null,
            child: const Text('Ver planos'),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final enabled = _busy == null;
    final preview = _preview;
    final pickedImage = _pickedImage;
    final report = _report;
    final providerNotice = _effort == AnalysisEffort.medio
        ? 'O Gemini analisa o texto e a Groq transcreve os prints. A Tavily pesquisa as fontes.'
        : 'A Groq processa o conteúdo. A Tavily pesquisa as fontes.';
    final history = _history;
    final type = Theme.of(context).textTheme;

    if (_showPlans) {
      return PlansView(
        plan: _plan,
        loading: _planLoading,
        onReload: _loadPlan,
        onClose: () => setState(() => _showPlans = false),
        activate: _activatePlus,
      );
    }

    return SafeArea(
      top: false,
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 792),
          child: ListView(
            controller: _scroll,
            padding: const EdgeInsets.fromLTRB(20, 28, 20, 36),
            children: [
              Wrap(
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 8,
                children: [
                  TextButton.icon(
                    onPressed: enabled ? _openPlans : null,
                    icon: const Icon(Icons.speed, size: 18),
                    label: const Text('Planos'),
                  ),
                  if (_plan?.plus == true)
                    const Chip(label: Text('PLUS'), backgroundColor: tint),
                ],
              ),
              if (_busy case final String progress) ...[
                FeedbackLine(progress, progress: true),
                const SizedBox(height: 12),
              ],
              if (_error case final String error) ...[
                FeedbackLine(error, error: true),
                const SizedBox(height: 12),
              ],
              if (_notice case final String notice) ...[
                FeedbackLine(notice),
                const SizedBox(height: 12),
              ],
              if (preview != null)
                Panel(
                  rule: cyan,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const DisplayTitle('Revise o conteúdo'),
                      const SizedBox(height: 16),
                      if (preview.text case final String text)
                        ColoredBox(
                          color: surface,
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: SelectableText(text),
                          ),
                        ),
                      if (preview.bytes case final Uint8List bytes)
                        ConstrainedBox(
                          constraints: const BoxConstraints(maxHeight: 360),
                          child: Image.memory(
                            bytes,
                            fit: BoxFit.contain,
                            semanticLabel: 'Prévia do print',
                            errorBuilder: (_, _, _) =>
                                const Text('Não foi possível exibir a imagem.'),
                          ),
                        ),
                      const SizedBox(height: 16),
                      Text(
                        providerNotice,
                        style: const TextStyle(color: muted),
                      ),
                      const SizedBox(height: 16),
                      _effortControl(enabled),
                      const SizedBox(height: 12),
                      FilledButton.icon(
                        onPressed: enabled && _canAnalyze
                            ? () => _submit(preview)
                            : null,
                        icon: const Icon(Icons.arrow_outward, size: 17),
                        iconAlignment: IconAlignment.end,
                        label: const Text('Confirmar envio'),
                      ),
                      TextButton(
                        onPressed: enabled
                            ? () => setState(() {
                                _preview = null;
                                _error = null;
                              })
                            : null,
                        child: const Text('Cancelar prévia'),
                      ),
                    ],
                  ),
                )
              else ...[
                const DisplayTitle('Nova análise'),
                const SizedBox(height: 8),
                Text(
                  widget.confirmBeforeSending
                      ? 'Digite um texto ou escolha um print para revisar.'
                      : providerNotice,
                  style: const TextStyle(color: muted),
                ),
                const SizedBox(height: 18),
                TextField(
                  controller: _text,
                  enabled: enabled,
                  minLines: 4,
                  maxLines: 6,
                  maxLength: maxText,
                  decoration: const InputDecoration(
                    labelText: 'Texto para análise',
                    floatingLabelBehavior: FloatingLabelBehavior.always,
                  ),
                ),
                const SizedBox(height: 4),
                _effortControl(enabled),
                const SizedBox(height: 12),
                OverflowBar(
                  spacing: 8,
                  overflowSpacing: 8,
                  overflowAlignment: OverflowBarAlignment.start,
                  children: [
                    FilledButton.icon(
                      onPressed: enabled && _canAnalyze ? _sendText : null,
                      icon: const Icon(Icons.arrow_forward, size: 17),
                      iconAlignment: IconAlignment.end,
                      label: Text(
                        widget.confirmBeforeSending
                            ? 'Revisar texto'
                            : 'Enviar texto',
                      ),
                    ),
                    OutlinedButton.icon(
                      onPressed: enabled && _canAnalyze ? _pickImage : null,
                      icon: const Icon(Icons.image_outlined, size: 18),
                      label: Text(
                        pickedImage == null ? 'Escolher print' : 'Trocar print',
                      ),
                    ),
                  ],
                ),
                if (pickedImage != null) ...[
                  const SizedBox(height: 12),
                  Panel(
                    child: Wrap(
                      spacing: 8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        const Text('Print selecionado'),
                        FilledButton(
                          onPressed: enabled && _canAnalyze
                              ? () => _sendOrReview(pickedImage)
                              : null,
                          child: Text(
                            widget.confirmBeforeSending
                                ? 'Revisar print'
                                : 'Enviar print',
                          ),
                        ),
                        TextButton(
                          onPressed: enabled
                              ? () => setState(() => _pickedImage = null)
                              : null,
                          child: const Text('Remover'),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
              if (report != null) ...[
                const SizedBox(height: 32),
                ReportView(report: report),
              ],
              const SizedBox(height: 28),
              Panel(
                color: tint,
                rule: blue,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Semantics(
                      header: true,
                      child: Text('Captura de tela', style: type.titleLarge),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      'Toque na logo flutuante para capturar. Segure para mover '
                      'ou arraste até a lixeira para remover.',
                      style: TextStyle(color: muted),
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      onPressed: enabled ? _toggleOverlay : null,
                      icon: const Icon(Icons.screenshot_outlined, size: 18),
                      label: Text(
                        _overlay
                            ? 'Desativar botão flutuante'
                            : _allowed
                            ? 'Ativar botão flutuante'
                            : 'Autorizar sobreposição',
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              const Divider(height: 20),
              Semantics(
                header: true,
                child: Text('Histórico', style: type.titleLarge),
              ),
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton.icon(
                  onPressed: enabled ? () => _loadHistory(0) : null,
                  icon: const Icon(Icons.schedule_outlined, size: 18),
                  label: Text(
                    history == null ? 'Abrir histórico' : 'Atualizar histórico',
                  ),
                ),
              ),
              if (history != null) ...[
                if (history.isEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 10),
                    child: Text(
                      _offset == 0
                          ? 'Você ainda não tem análises.'
                          : 'Fim do histórico.',
                      style: const TextStyle(color: muted),
                    ),
                  ),
                for (final item in history) ...[
                  const Divider(height: 28),
                  Text(_historyTitle(item.text), style: type.titleMedium),
                  Wrap(
                    spacing: 4,
                    children: [
                      TextButton.icon(
                        onPressed: enabled
                            ? () => _run('Carregando análise…', () async {
                                final detail = await _api.detail(item.id);
                                if (mounted) {
                                  setState(() => _report = detail);
                                }
                              })
                            : null,
                        icon: const Icon(Icons.arrow_outward, size: 16),
                        iconAlignment: IconAlignment.end,
                        label: const Text('Ver análise'),
                      ),
                      TextButton(
                        style: TextButton.styleFrom(foregroundColor: danger),
                        onPressed: enabled ? () => _delete(item.id) : null,
                        child: const Text('Excluir'),
                      ),
                    ],
                  ),
                ],
                Wrap(
                  children: [
                    if (_offset > 0)
                      TextButton(
                        onPressed: enabled
                            ? () => _loadHistory(_offset - historyPageSize)
                            : null,
                        child: const Text('Anterior'),
                      ),
                    if (history.length == historyPageSize)
                      TextButton(
                        onPressed: enabled
                            ? () => _loadHistory(_offset + historyPageSize)
                            : null,
                        child: const Text('Próxima'),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  String _historyTitle(String value) {
    final text = value.trim();
    if (text.isEmpty) return 'Análise de print';
    return text.characters.length > 120
        ? '${text.characters.take(120)}…'
        : text;
  }
}
