import 'package:flutter/material.dart';

import 'analysis_api.dart';
import 'identity.dart';

const _plusPrice = r'R$ 20';

class PlansView extends StatefulWidget {
  const PlansView({
    super.key,
    required this.plan,
    required this.loading,
    required this.onReload,
    required this.onClose,
    required this.activate,
    required this.onActivated,
  });

  final AccountPlan? plan;
  final bool loading;
  final VoidCallback onReload;
  final VoidCallback onClose;
  final Future<AccountPlan> Function() activate;
  final ValueChanged<AccountPlan> onActivated;

  @override
  State<PlansView> createState() => _PlansViewState();
}

class _PlansViewState extends State<PlansView> {
  bool _checkout = false;
  bool _pix = false;
  bool _busy = false;
  String? _error;

  bool get _canUpgrade =>
      widget.plan?.demoCheckout == true && widget.plan?.plus == false;

  void _back() {
    if (_busy) return;
    if (!_checkout) {
      widget.onClose();
      return;
    }
    setState(() {
      _checkout = false;
      _pix = false;
      _error = null;
    });
  }

  Future<void> _activate() async {
    if (_busy || !_pix || !_canUpgrade) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final plan = await widget.activate();
      if (mounted) widget.onActivated(plan);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = error is ApiError
            ? error.message
            : 'Não foi possível ativar o Plus. Tente novamente.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final plan = widget.plan;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: SafeArea(
        top: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: ListView(
              key: ValueKey(_checkout),
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 32),
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: _busy ? null : _back,
                    icon: const Icon(Icons.arrow_back),
                    label: Text(
                      _checkout ? 'Voltar aos planos' : 'Voltar à análise',
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                if (_checkout)
                  ..._payment(_canUpgrade)
                else ...[
                  const DisplayTitle('Planos do AutenticAI'),
                  const SizedBox(height: 10),
                  if (plan == null && widget.loading)
                    const FeedbackLine('Consultando seu plano…', progress: true)
                  else if (plan == null) ...[
                    const FeedbackLine(
                      'Não foi possível consultar seu plano.',
                      error: true,
                    ),
                    TextButton(
                      onPressed: widget.onReload,
                      child: const Text('Tentar novamente'),
                    ),
                  ],
                  const SizedBox(height: 12),
                  _planCard(
                    title: 'Gratuito',
                    price: r'R$ 0',
                    current: plan?.plus == false,
                    checks: '${plan?.dailyLimit ?? 3} verificações por dia',
                    efforts: 'Esforço Leve',
                  ),
                  const SizedBox(height: 12),
                  _planCard(
                    title: 'Plus',
                    price: '$_plusPrice / mês',
                    current: plan?.plus == true,
                    checks: 'Verificações ilimitadas',
                    efforts: 'Leve, Médio, Alto e Ultra',
                    plus: true,
                    action: _canUpgrade
                        ? FilledButton(
                            onPressed: () => setState(() => _checkout = true),
                            child: const Text('Simular upgrade'),
                          )
                        : plan?.plus == false
                        ? const Text('Checkout indisponível neste ambiente.')
                        : null,
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Médio, Alto e Ultra são demonstrativos. Toda análise usa o esforço Leve.',
                    style: TextStyle(color: muted),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _planCard({
    required String title,
    required String price,
    required bool current,
    required String checks,
    required String efforts,
    bool plus = false,
    Widget? action,
  }) {
    final type = Theme.of(context).textTheme;
    return Panel(
      color: plus ? tint : paper,
      rule: plus ? blue : border,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            spacing: 10,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(title, style: type.titleLarge),
              if (current)
                const Text('Plano atual', style: TextStyle(color: blue)),
            ],
          ),
          const SizedBox(height: 8),
          Text(price, style: type.headlineMedium),
          if (action != null) ...[const SizedBox(height: 12), action],
          const Divider(height: 24),
          for (final feature in [
            checks,
            'Verificação de informações',
            'Indícios de conteúdo gerado por IA',
            efforts,
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: 5),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Padding(
                    padding: EdgeInsets.only(top: 3, right: 8),
                    child: Icon(Icons.check, size: 17, color: blue),
                  ),
                  Expanded(child: Text(feature)),
                ],
              ),
            ),
        ],
      ),
    );
  }

  List<Widget> _payment(bool canUpgrade) => [
    const DisplayTitle('Checkout demonstrativo'),
    const SizedBox(height: 10),
    const Text(
      'A ativação do Plus é uma simulação sem cobrança ou coleta de dados financeiros.',
    ),
    const SizedBox(height: 16),
    const Panel(
      color: tint,
      rule: blue,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('AutenticAI Plus · $_plusPrice / mês'),
          Text(
            r'Total a pagar · R$ 0,00',
            style: TextStyle(fontWeight: FontWeight.w700),
          ),
        ],
      ),
    ),
    const SizedBox(height: 16),
    Text('Forma de pagamento', style: Theme.of(context).textTheme.titleLarge),
    const SizedBox(height: 8),
    Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        const OutlinedButton(onPressed: null, child: Text('Apple Pay')),
        const OutlinedButton(onPressed: null, child: Text('Google Pay')),
        OutlinedButton.icon(
          onPressed: _busy ? null : () => setState(() => _pix = true),
          style: _pix ? OutlinedButton.styleFrom(backgroundColor: tint) : null,
          icon: const Icon(Icons.qr_code),
          label: const Text('PIX'),
        ),
        const OutlinedButton(onPressed: null, child: Text('Cartão de crédito')),
      ],
    ),
    if (_pix) ...[
      const SizedBox(height: 16),
      Panel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Image.asset(
              'assets/pix-demonstrativo.png',
              width: 136,
              height: 136,
              semanticLabel: 'QR Code PIX ilustrativo, sem valor de pagamento',
            ),
            const SizedBox(height: 10),
            const Text('PIX demonstrativo · $_plusPrice'),
            const Text('Toque em Continuar para simular a ativação.'),
            const Text(
              'Seu pagamento pode ser processado em até 24h (mensagem simulada).',
            ),
          ],
        ),
      ),
      const SizedBox(height: 12),
      if (_error case final String error) FeedbackLine(error, error: true),
      if (!canUpgrade)
        const FeedbackLine('O checkout demonstrativo está indisponível.'),
      FilledButton(
        onPressed: canUpgrade && !_busy ? _activate : null,
        child: Text(_busy ? 'Ativando…' : 'Continuar'),
      ),
    ],
  ];
}
