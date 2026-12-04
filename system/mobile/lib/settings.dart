import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'analysis_api.dart';
import 'identity.dart';
import 'plans.dart';

const confirmBeforeSendingKey = 'confirmar_antes_de_enviar';

enum _Section {
  general('Geral', Icons.tune),
  account('Conta', Icons.person_outline),
  billing('Faturamento', Icons.receipt_long_outlined),
  usage('Utilização', Icons.speed);

  const _Section(this.label, this.icon);
  final String label;
  final IconData icon;
}

class SettingsDialog extends StatefulWidget {
  const SettingsDialog({
    super.key,
    required this.auth,
    required this.user,
    required this.api,
  });

  final GoTrueClient auth;
  final User user;
  final AnalysisApi api;

  @override
  State<SettingsDialog> createState() => _SettingsDialogState();
}

class _SettingsDialogState extends State<SettingsDialog> {
  late User _user = widget.user;
  late final _name = TextEditingController(
    text: [_user.userMetadata?['full_name'], _user.userMetadata?['name']]
        .whereType<String>()
        .map((name) => name.trim())
        .firstWhere((name) => name.isNotEmpty, orElse: () => ''),
  );
  Future<AccountPlan>? _plan;
  Future<AccountUsage>? _usage;
  late final StreamSubscription<AuthState> _auth;
  _Section _section = _Section.general;
  bool _saving = false;
  bool _failed = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    _auth = widget.auth.onAuthStateChange.listen((state) {
      if (mounted &&
          state.session?.user.id != widget.user.id &&
          ModalRoute.of(context)?.isCurrent == true) {
        Navigator.pop(context);
      }
    }, onError: (Object _) {});
  }

  @override
  void dispose() {
    unawaited(_auth.cancel());
    _name.dispose();
    super.dispose();
  }

  Future<void> _save(Map<String, dynamic> data) async {
    if (_saving || widget.auth.currentUser?.id != widget.user.id) return;
    setState(() {
      _saving = true;
      _message = null;
    });
    try {
      final response = await widget.auth.updateUser(UserAttributes(data: data));
      if (!mounted) return;
      setState(() {
        _user = response.user ?? _user;
        _failed = false;
        _message = 'Alteração salva.';
      });
    } on Exception {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _message = 'Não foi possível salvar a alteração. Tente novamente.';
      });
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _saveName() {
    final name = _name.text.trim();
    if (name.isNotEmpty) {
      unawaited(_save({'full_name': name}));
      return;
    }
    setState(() {
      _failed = true;
      _message = 'Informe um nome.';
    });
  }

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      child: SizedBox(
        width: 640,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 8, 8, 8),
              child: Row(
                children: [
                  Expanded(
                    child: Semantics(
                      header: true,
                      child: Text('Configurações', style: type.titleLarge),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Fechar configurações',
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final wide = constraints.maxWidth >= 540;
                    final navigation = Wrap(
                      direction: wide ? Axis.vertical : Axis.horizontal,
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        for (final section in _Section.values)
                          ChoiceChip(
                            avatar: Icon(section.icon, size: 17),
                            label: Text(section.label),
                            selected: _section == section,
                            showCheckmark: false,
                            selectedColor: tint,
                            onSelected: _saving
                                ? null
                                : (_) {
                                    FocusScope.of(context).unfocus();
                                    setState(() {
                                      if (section != _Section.general) {
                                        _plan ??= widget.api.plan();
                                      }
                                      if (section == _Section.usage) {
                                        _usage ??= widget.api.usage();
                                      }
                                      _section = section;
                                      _message = null;
                                    });
                                  },
                          ),
                      ],
                    );
                    final content = Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(_section.label, style: type.titleLarge),
                        const SizedBox(height: 12),
                        FutureBuilder<AccountPlan>(
                          future: _plan,
                          builder: (context, plan) => _content(plan),
                        ),
                        if (_saving || _message != null) ...[
                          const SizedBox(height: 12),
                          FeedbackLine(
                            _saving ? 'Salvando…' : _message!,
                            error: !_saving && _failed,
                            progress: _saving,
                          ),
                        ],
                      ],
                    );
                    return wide
                        ? Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              navigation,
                              const SizedBox(width: 22),
                              Expanded(child: content),
                            ],
                          )
                        : Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              navigation,
                              const Divider(height: 24),
                              content,
                            ],
                          );
                  },
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _content(AsyncSnapshot<AccountPlan> snapshot) {
    final plan = snapshot.data;
    final planName = plan == null
        ? snapshot.hasError
              ? 'Indisponível'
              : 'Consultando…'
        : plan.plus
        ? 'Plus'
        : 'Gratuito';

    return switch (_section) {
      _Section.general => SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: const Text('Confirmar antes de enviar'),
        subtitle: const Text(
          'Revise o texto ou o print escolhido antes da análise.',
        ),
        value: _user.userMetadata?[confirmBeforeSendingKey] != false,
        onChanged: _saving
            ? null
            : (value) => _save({confirmBeforeSendingKey: value}),
      ),
      _Section.account => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _name,
            decoration: const InputDecoration(
              labelText: 'Nome',
              counterText: '',
            ),
            maxLength: 100,
            textCapitalization: TextCapitalization.words,
            textInputAction: TextInputAction.done,
            enabled: !_saving,
            onSubmitted: (_) => _saveName(),
          ),
          const SizedBox(height: 10),
          Align(
            alignment: Alignment.centerLeft,
            child: FilledButton(
              onPressed: _saving ? null : _saveName,
              child: const Text('Salvar nome'),
            ),
          ),
          _detail('E-mail', _user.email ?? 'Indisponível'),
          _detail('Plano atual', planName),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: _saving ? null : () => Navigator.pop(context, true),
              icon: const Icon(Icons.arrow_forward),
              label: const Text('Gerenciar plano'),
            ),
          ),
        ],
      ),
      _Section.billing => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const FeedbackLine(
            'Faturamento demonstrativo. Nenhuma cobrança real será realizada.',
          ),
          _detail('Plano atual', planName),
          if (plan != null) ...[
            _detail('Valor da assinatura', plan.plus ? plusPrice : r'R$ 0'),
            _detail('Periodicidade', plan.plus ? 'Mensal' : 'Sem assinatura'),
            _detail(
              'Data de ativação',
              plan.plus ? _formatDate(plan.activatedOn) : '—',
            ),
            _detail(
              'Próxima renovação',
              plan.plus ? _formatDate(plan.renewsOn) : '—',
            ),
          ],
          if (snapshot.hasError)
            TextButton(
              onPressed: () => setState(() => _plan = widget.api.plan()),
              child: const Text('Tentar novamente'),
            ),
        ],
      ),
      _Section.usage => _usageView(plan?.dailyLimit),
    };
  }

  Widget _usageView(int? limit) => FutureBuilder<AccountUsage>(
    future: _usage,
    builder: (context, snapshot) {
      final usage = snapshot.data;
      if (snapshot.connectionState == ConnectionState.waiting) {
        return const FeedbackLine(
          'Consultando sua utilização…',
          progress: true,
        );
      }
      if (usage == null) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const FeedbackLine(
              'Não foi possível consultar sua utilização.',
              error: true,
            ),
            TextButton(
              onPressed: () => setState(() => _usage = widget.api.usage()),
              child: const Text('Tentar novamente'),
            ),
          ],
        );
      }
      final remaining = max(0, (limit ?? 0) - usage.today);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _detail('Verificações hoje', '${usage.today}'),
          _detail('Neste mês', '${usage.month}'),
          _detail('Total', '${usage.total}'),
          if (limit != null && limit > 0) ...[
            _detail('Cota diária restante', '$remaining de $limit'),
            const SizedBox(height: 6),
            LinearProgressIndicator(
              value: remaining / limit,
              minHeight: 6,
              semanticsLabel: 'Cota diária restante',
              semanticsValue: '$remaining de $limit',
            ),
          ],
          const SizedBox(height: 10),
          const Text(
            'Verificações aceitas para análise, incluindo envios com falha no processamento. Os períodos seguem o horário de Brasília.',
            style: TextStyle(color: muted, fontSize: 13),
          ),
        ],
      );
    },
  );

  Widget _detail(String label, String value) => Column(
    children: [
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 9),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Text(label, style: const TextStyle(color: muted)),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                value,
                textAlign: TextAlign.end,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ),
      const Divider(height: 1),
    ],
  );

  String _formatDate(String? date) =>
      date?.split('-').reversed.join('/') ?? 'Sem registro';
}
