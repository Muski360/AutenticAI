import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

const paper = Color(0xFFFFFDF8);
const surface = Color(0xFFF6F4EE);
const tint = Color(0xFFE7F1F1);
const ink = Color(0xFF102E44);
const navy = ink;
const muted = Color(0xFF4D6266);
const border = Color(0xFFD2D8D2);
const blue = Color(0xFF0B6375);
const cyan = Color(0xFF2DBBEF);
const success = Color(0xFF216346);
const danger = Color(0xFF96323C);
const warning = Color(0xFF78531A);

const _fieldBorder = Color(0xFF8E9694);
const _display = TextStyle(
  fontFamily: 'serif',
  fontFamilyFallback: ['Georgia'],
  fontWeight: FontWeight.w400,
  color: ink,
);

ThemeData investigationTheme() {
  final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(6));
  final base = ThemeData(
    useMaterial3: true,
    fontFamily: 'Inter',
    colorScheme: const ColorScheme.light(
      primary: blue,
      onPrimary: paper,
      secondary: navy,
      surface: paper,
      onSurface: ink,
      outline: muted,
      outlineVariant: border,
      error: danger,
    ),
    scaffoldBackgroundColor: surface,
    dividerColor: border,
    visualDensity: VisualDensity.standard,
    appBarTheme: const AppBarTheme(
      backgroundColor: navy,
      foregroundColor: paper,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      shape: Border(bottom: BorderSide(color: Color(0xFF3C535B))),
      systemOverlayStyle: SystemUiOverlayStyle.light,
      titleSpacing: 20,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: navy,
        foregroundColor: paper,
        shape: shape,
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        textStyle: const TextStyle(fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: navy,
        side: const BorderSide(color: _fieldBorder),
        shape: shape,
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        textStyle: const TextStyle(fontWeight: FontWeight.w600),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: blue,
        shape: shape,
        minimumSize: const Size(0, 48),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: paper,
      labelStyle: const TextStyle(color: muted),
      alignLabelWithHint: true,
      contentPadding: const EdgeInsets.all(16),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(6)),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(6),
        borderSide: const BorderSide(color: _fieldBorder),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(6),
        borderSide: const BorderSide(color: blue, width: 2),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: paper,
      shape: shape,
      titleTextStyle: _display.copyWith(fontSize: 28, height: 1.1),
    ),
  );
  return base.copyWith(
    textTheme: base.textTheme
        .apply(bodyColor: ink, displayColor: ink)
        .copyWith(
          bodyMedium: const TextStyle(
            fontFamily: 'Inter',
            fontSize: 16,
            height: 1.5,
            color: ink,
          ),
          displaySmall: _display.copyWith(fontSize: 46, height: 1.02),
          headlineMedium: _display.copyWith(fontSize: 36, height: 1.06),
          titleLarge: _display.copyWith(fontSize: 28, height: 1.12),
          titleMedium: const TextStyle(
            fontFamily: 'Inter',
            fontSize: 19,
            fontWeight: FontWeight.w600,
            letterSpacing: -.5,
            color: ink,
          ),
        ),
  );
}

class BrandLockup extends StatelessWidget {
  const BrandLockup({super.key});

  @override
  Widget build(BuildContext context) => Image.asset(
    'assets/brand.webp',
    width: 142,
    height: 34,
    fit: BoxFit.cover,
    color: paper,
    colorBlendMode: BlendMode.srcIn,
    semanticLabel: 'AutenticAI',
    errorBuilder: (_, _, _) => const Text('AutenticAI'),
  );
}

class DisplayTitle extends StatelessWidget {
  const DisplayTitle(this.title, {super.key});
  final String title;

  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: Text(title, style: Theme.of(context).textTheme.headlineMedium),
  );
}

class Panel extends StatelessWidget {
  const Panel({
    super.key,
    required this.child,
    this.color = paper,
    this.rule = border,
  });
  final Widget child;
  final Color color;
  final Color rule;

  @override
  Widget build(BuildContext context) => Material(
    color: color,
    shape: Border(top: BorderSide(color: rule, width: 2)),
    child: Padding(padding: const EdgeInsets.all(16), child: child),
  );
}

class FeedbackLine extends StatelessWidget {
  const FeedbackLine(
    this.message, {
    super.key,
    this.error = false,
    this.progress = false,
  });
  final String message;
  final bool error;
  final bool progress;

  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    child: Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: error ? const Color(0xFFF8E9E6) : tint,
        border: Border(
          left: BorderSide(color: error ? danger : blue, width: 3),
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (progress && !MediaQuery.disableAnimationsOf(context))
            const Padding(
              padding: EdgeInsets.only(top: 3),
              child: SizedBox.square(
                dimension: 16,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            )
          else
            Icon(
              progress
                  ? Icons.hourglass_empty
                  : error
                  ? Icons.error_outline
                  : Icons.info_outline,
              size: 20,
              color: error ? danger : blue,
            ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(message, style: TextStyle(color: error ? danger : ink)),
          ),
        ],
      ),
    ),
  );
}

class Verdict extends StatelessWidget {
  const Verdict({super.key, required this.text, required this.code});
  final String text;
  final Object? code;

  @override
  Widget build(BuildContext context) {
    final (color, background, icon) = switch (code) {
      'sustentada' => (success, const Color(0xFFE5F0E7), Icons.check),
      'contradita' => (danger, const Color(0xFFF8E9E6), Icons.close),
      'mista' => (warning, const Color(0xFFF6EDDA), Icons.change_history),
      _ => (muted, tint, Icons.remove),
    };
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(3),
        color: background,
      ),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
      child: Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 6,
        children: [
          Icon(icon, size: 14, color: color),
          Text(
            text,
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class EvidenceOrbit extends StatelessWidget {
  const EvidenceOrbit({super.key});

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: SizedBox(
      width: 220,
      height: 220,
      child: CustomPaint(
        painter: _OrbitLines(),
        child: Center(
          child: Image.asset('assets/symbol.webp', width: 96, height: 96),
        ),
      ),
    ),
  );
}

class _OrbitLines extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final stroke = Paint()
      ..color = const Color(0xFF50727C)
      ..style = PaintingStyle.stroke;
    for (final radius in [53.0, 77.0, 100.0]) {
      canvas.drawCircle(center, radius, stroke);
    }
    canvas.drawLine(
      center.translate(-110, 0),
      center.translate(110, 0),
      stroke,
    );
    canvas.drawLine(
      center.translate(0, -110),
      center.translate(0, 110),
      stroke,
    );
    canvas.drawCircle(center.translate(55, -54), 4, Paint()..color = cyan);
  }

  @override
  bool shouldRepaint(covariant _OrbitLines oldDelegate) => false;
}
