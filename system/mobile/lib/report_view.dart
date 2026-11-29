import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'analysis_api.dart';
import 'identity.dart';

class ReportView extends StatelessWidget {
  const ReportView({super.key, required this.report});
  final AnalysisReport report;
  static const _labels = {
    'sustentada': 'Sustentada',
    'contradita': 'Contradita',
    'mista': 'Evidências mistas',
    'inconclusiva': 'Inconclusiva',
  };

  @override
  Widget build(BuildContext context) {
    final claims = report.claims;
    final sources = report.sources;
    final type = Theme.of(context).textTheme;
    final findings = Panel(
      rule: blue,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: Text('Afirmações', style: type.titleLarge),
          ),
          const SizedBox(height: 8),
          if (report.text case final String text when text.isNotEmpty)
            ExpansionTile(
              tilePadding: EdgeInsets.zero,
              childrenPadding: const EdgeInsets.only(bottom: 12),
              shape: const Border(bottom: BorderSide(color: border)),
              collapsedShape: const Border(bottom: BorderSide(color: border)),
              title: const Text('Texto analisado'),
              expandedAlignment: Alignment.centerLeft,
              children: [SelectableText(text)],
            ),
          if (report.limitation case final String note) ...[
            const SizedBox(height: 12),
            FeedbackLine(note),
          ],
          if (claims.isEmpty) ...[
            const SizedBox(height: 12),
            const Text('Nenhuma afirmação verificável foi identificada.'),
          ],
          for (final (index, claim) in claims.indexed) ...[
            if (index == 0)
              const SizedBox(height: 18)
            else
              const Divider(height: 30),
            Text(claim.text, style: type.titleMedium),
            const SizedBox(height: 9),
            Align(
              alignment: Alignment.centerLeft,
              child: Verdict(
                text: _labels[claim.classification] ?? 'Inconclusiva',
                code: claim.classification,
              ),
            ),
            const SizedBox(height: 10),
            Text(claim.explanation),
            if (claim.references.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                'Fontes: ${claim.references.join(', ')}',
                style: const TextStyle(color: muted),
              ),
            ],
          ],
        ],
      ),
    );
    final citations = Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: Text('Fontes', style: type.titleLarge),
          ),
          const SizedBox(height: 8),
          if (sources.isEmpty)
            const Text(
              'Nenhuma fonte disponível para este relatório.',
              style: TextStyle(color: muted),
            ),
          for (final (index, source) in sources.indexed) ...[
            const Divider(height: 12),
            if (Uri.tryParse(source.url) case final Uri link
                when (link.isScheme('https') || link.isScheme('http')) &&
                    link.host.isNotEmpty &&
                    link.userInfo.isEmpty)
              TextButton(
                onPressed: () =>
                    launchUrl(link, mode: LaunchMode.externalApplication),
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(
                    vertical: 8,
                    horizontal: 4,
                  ),
                ),
                child: Row(
                  children: [
                    Expanded(child: Text('${index + 1}. ${source.title}')),
                    const SizedBox(width: 6),
                    const Icon(Icons.arrow_outward, size: 16),
                  ],
                ),
              )
            else
              Text('${index + 1}. ${source.title}'),
          ],
        ],
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const DisplayTitle('Resultado'),
        const SizedBox(height: 16),
        LayoutBuilder(
          builder: (context, constraints) => constraints.maxWidth >= 640
              ? Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(flex: 2, child: findings),
                    const SizedBox(width: 14),
                    Expanded(child: citations),
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [findings, const SizedBox(height: 14), citations],
                ),
        ),
        const SizedBox(height: 14),
        Panel(
          color: tint,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Semantics(
                header: true,
                child: Text(
                  'Indícios de conteúdo gerado por IA',
                  style: type.titleLarge,
                ),
              ),
              const SizedBox(height: 8),
              Text(report.aiSignals ?? 'O relatório não apontou indícios.'),
              const Text(
                'Indícios não confirmam autoria.',
                style: TextStyle(color: muted),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
