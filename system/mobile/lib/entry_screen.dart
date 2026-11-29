import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'identity.dart';

enum _AccessMode { login, signup, confirm }

class EntryScreen extends StatefulWidget {
  const EntryScreen({super.key, this.auth});
  final GoTrueClient? auth;

  @override
  State<EntryScreen> createState() => _EntryScreenState();
}

class _EntryScreenState extends State<EntryScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _secret = TextEditingController();
  final _codeFocus = FocusNode();
  _AccessMode _mode = _AccessMode.login;
  String? _progress;
  String? _error;

  bool get _confirming => _mode == _AccessMode.confirm;

  void _changeMode(_AccessMode mode) {
    _secret.clear();
    setState(() {
      _mode = mode;
      _error = null;
    });
  }

  Future<void> _run(
    String progress,
    Future<void> Function() action,
    String failure,
  ) async {
    if (_progress != null) return;
    setState(() {
      _progress = progress;
      _error = null;
    });
    try {
      await action();
    } on AuthException catch (error) {
      if (mounted) setState(() => _error = _authMessage(error, failure));
    } catch (_) {
      if (mounted) setState(() => _error = failure);
    } finally {
      if (mounted) setState(() => _progress = null);
    }
  }

  Future<void> _submit(GoTrueClient auth) async {
    if (_progress != null || !_form.currentState!.validate()) return;
    final mode = _mode;
    final email = _email.text.trim();
    final secret = _secret.text;
    await _run(
      switch (mode) {
        _AccessMode.login => 'Entrando…',
        _AccessMode.signup => 'Criando conta…',
        _AccessMode.confirm => 'Confirmando e-mail…',
      },
      () async {
        final response = await switch (mode) {
          _AccessMode.login => auth.signInWithPassword(
            email: email,
            password: secret,
          ),
          _AccessMode.signup => auth.signUp(email: email, password: secret),
          _AccessMode.confirm => auth.verifyOTP(
            email: email,
            token: secret,
            type: OtpType.email,
          ),
        };
        if (!mounted || response.session != null) return;
        if (mode != _AccessMode.signup) {
          throw StateError('Sessão indisponível.');
        }
        _changeMode(_AccessMode.confirm);
        _codeFocus.requestFocus();
      },
      switch (mode) {
        _AccessMode.login => 'Não foi possível entrar. Tente novamente.',
        _AccessMode.signup =>
          'Não foi possível criar a conta. Confira os dados ou tente entrar.',
        _AccessMode.confirm =>
          'Não foi possível confirmar o e-mail. Confira o código e tente novamente.',
      },
    );
  }

  Future<void> _openGoogle(GoTrueClient auth) =>
      _run('Abrindo login Google…', () async {
        final opened = await auth.signInWithOAuth(
          OAuthProvider.google,
          redirectTo: 'br.edu.senai.autenticai://login-callback',
          authScreenLaunchMode: LaunchMode.externalApplication,
        );
        if (!opened) throw StateError('Falha ao abrir o navegador.');
      }, 'Não foi possível abrir o login Google. Tente novamente.');

  @override
  void dispose() {
    _email.dispose();
    _secret.dispose();
    _codeFocus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = widget.auth;
    final enabled = _progress == null;
    final action = switch (_mode) {
      _AccessMode.login => 'Entrar com e-mail',
      _AccessMode.signup => 'Criar conta',
      _AccessMode.confirm => 'Confirmar e-mail',
    };

    final form = Padding(
      padding: const EdgeInsets.fromLTRB(22, 24, 22, 36),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          DisplayTitle(switch (_mode) {
            _AccessMode.login => 'Acesso',
            _AccessMode.signup => 'Cadastro',
            _AccessMode.confirm => 'Confirmação de e-mail',
          }),
          const SizedBox(height: 20),
          if (auth == null)
            const FeedbackLine('O acesso ainda não está configurado.')
          else
            Form(
              key: _form,
              child: AutofillGroup(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_error case final String error) ...[
                      FeedbackLine(error, error: true),
                      const SizedBox(height: 12),
                    ],
                    TextFormField(
                      controller: _email,
                      enabled: enabled,
                      readOnly: _confirming,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      autofillHints: const [AutofillHints.username],
                      decoration: const InputDecoration(labelText: 'E-mail'),
                      validator: (value) =>
                          RegExp(r'^[^\s@]+@[^\s@]+$').hasMatch(value!.trim())
                          ? null
                          : 'Informe um e-mail válido.',
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      key: ValueKey(_mode),
                      controller: _secret,
                      focusNode: _confirming ? _codeFocus : null,
                      enabled: enabled,
                      obscureText: !_confirming,
                      autocorrect: false,
                      enableSuggestions: false,
                      keyboardType: _confirming
                          ? TextInputType.number
                          : TextInputType.visiblePassword,
                      inputFormatters: _confirming
                          ? [FilteringTextInputFormatter.digitsOnly]
                          : null,
                      autofillHints: [
                        switch (_mode) {
                          _AccessMode.login => AutofillHints.password,
                          _AccessMode.signup => AutofillHints.newPassword,
                          _AccessMode.confirm => AutofillHints.oneTimeCode,
                        },
                      ],
                      textInputAction: TextInputAction.done,
                      onFieldSubmitted: (_) => _submit(auth),
                      decoration: InputDecoration(
                        labelText: _confirming
                            ? 'Código de confirmação'
                            : 'Senha',
                        helperText: _confirming
                            ? 'Use o código do e-mail ou confirme pelo link e volte para entrar.'
                            : null,
                        helperMaxLines: 5,
                      ),
                      validator: (value) => value!.isEmpty
                          ? (_confirming
                                ? 'Informe o código.'
                                : 'Informe a senha.')
                          : null,
                    ),
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: enabled ? () => _submit(auth) : null,
                      child: Text(action),
                    ),
                    TextButton(
                      onPressed: enabled
                          ? () => _changeMode(
                              _mode == _AccessMode.login
                                  ? _AccessMode.signup
                                  : _AccessMode.login,
                            )
                          : null,
                      child: Text(
                        _mode == _AccessMode.login
                            ? 'Criar conta'
                            : 'Voltar para entrar',
                      ),
                    ),
                    if (!_confirming) ...[
                      const Divider(height: 20),
                      OutlinedButton.icon(
                        onPressed: enabled ? () => _openGoogle(auth) : null,
                        style: OutlinedButton.styleFrom(
                          backgroundColor: Colors.white,
                          foregroundColor: const Color(0xFF1F1F1F),
                        ),
                        icon: Image.asset(
                          'assets/google-g.png',
                          width: 18,
                          height: 18,
                          fit: BoxFit.contain,
                          excludeFromSemantics: true,
                        ),
                        label: const Text('Entrar com Google'),
                      ),
                    ],
                    if (_progress case final String progress) ...[
                      const SizedBox(height: 12),
                      FeedbackLine(progress, progress: true),
                    ],
                  ],
                ),
              ),
            ),
        ],
      ),
    );

    return SafeArea(
      top: false,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final wide = !_confirming && constraints.maxWidth >= 740;
          return ListView(
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1024),
                  child: wide
                      ? Padding(
                          padding: const EdgeInsets.all(32),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Expanded(child: _AccessIntro(wide: true)),
                              const SizedBox(width: 22),
                              Expanded(child: form),
                            ],
                          ),
                        )
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (!_confirming) const _AccessIntro(wide: false),
                            Center(
                              child: ConstrainedBox(
                                constraints: const BoxConstraints(
                                  maxWidth: 520,
                                ),
                                child: form,
                              ),
                            ),
                          ],
                        ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _AccessIntro extends StatelessWidget {
  const _AccessIntro({required this.wide});
  final bool wide;

  @override
  Widget build(BuildContext context) {
    final type = Theme.of(context).textTheme;
    final roomForOrbit =
        wide || MediaQuery.textScalerOf(context).scale(36) < 48;
    return Container(
      decoration: const BoxDecoration(color: navy),
      clipBehavior: Clip.hardEdge,
      child: Stack(
        children: [
          if (roomForOrbit)
            Positioned.fill(
              child: Align(
                alignment: wide ? Alignment.bottomRight : Alignment.centerRight,
                child: Transform.translate(
                  offset: Offset(wide ? 26 : 80, wide ? 32 : 0),
                  child: const Opacity(opacity: .58, child: EvidenceOrbit()),
                ),
              ),
            ),
          Padding(
            padding: wide
                ? const EdgeInsets.fromLTRB(34, 42, 44, 158)
                : EdgeInsets.fromLTRB(22, 24, roomForOrbit ? 86 : 22, 27),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const ColoredBox(
                  color: cyan,
                  child: SizedBox(width: 28, height: 2),
                ),
                const SizedBox(height: 14),
                Semantics(
                  header: true,
                  child: Text(
                    'Análise de informações',
                    style: (wide ? type.displaySmall : type.headlineMedium)
                        ?.copyWith(color: paper),
                  ),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Investigue textos e prints e consulte as fontes da análise.',
                  style: TextStyle(color: Color(0xFFDCE8EC)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

String _authMessage(AuthException error, String fallback) {
  if (error.statusCode == '429') {
    return 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';
  }
  return switch (error.code) {
    'invalid_credentials' => 'E-mail ou senha incorretos.',
    'email_not_confirmed' => 'Confirme seu e-mail antes de entrar.',
    'weak_password' => 'Escolha uma senha mais forte e tente novamente.',
    'otp_expired' =>
      'Código inválido ou expirado. Confira o código ou refaça o cadastro.',
    _ => fallback,
  };
}
