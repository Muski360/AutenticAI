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

  static const _bases = {
    'fontes': 'Fundamentada em fontes',
    'conhecimento_modelo': 'Conhecimento do modelo · sem confirmação externa',
  };

  static const _criteria = {
    'padroes': 'Padrões linguísticos',
    'previsibilidade': 'Previsibilidade',
    'estrutura': 'Estrutura',
    'repeticao': 'Repetição',
    'vocabulario': 'Vocabulário',
    'naturalidade': 'Naturalidade',
    'contexto': 'Contextualização',
  };

  @override
  Widget build(BuildContext context) {
    final claims = report.claims;
    final sources = report.sources;
    final type = Theme.of(context).textTheme;
    final assessment = report.aiAssessment;
    final unavailable = assessment?.status == 'indisponivel';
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
            if (_bases[claim.basis] case final String basis) ...[
              Text(basis, style: const TextStyle(color: muted)),
              const SizedBox(height: 4),
            ],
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
                onPressed: () => _openSource(context, link),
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
              if (assessment?.score case final int score) ...[
                Text('Pontuação heurística: $score%'),
                Semantics(
                  label: 'Pontuação heurística de indícios de IA',
                  value: '$score%',
                  child: ExcludeSemantics(
                    child: LinearProgressIndicator(value: score / 100),
                  ),
                ),
                const SizedBox(height: 8),
              ],
              if (unavailable)
                Text(
                  'Falha técnica na avaliação de indícios',
                  style: type.titleSmall,
                ),
              Text(
                assessment?.conclusion ??
                    report.aiSignals ??
                    'Este relatório não registra indícios de IA.',
              ),
              if (!unavailable)
                const Text(
                  'Indícios não comprovam autoria.',
                  style: TextStyle(color: muted),
                ),
              if (assessment != null)
                for (final signal in ['ia', 'humano'])
                  if (assessment.evidence.any(
                    (item) => item.signal == signal,
                  )) ...[
                    const SizedBox(height: 16),
                    Semantics(
                      header: true,
                      child: Text(
                        signal == 'ia'
                            ? 'Indícios de geração por IA'
                            : 'Traços compatíveis com escrita humana',
                        style: type.titleMedium,
                      ),
                    ),
                    for (final item in assessment.evidence.where(
                      (item) => item.signal == signal,
                    )) ...[
                      const SizedBox(height: 12),
                      Text(
                        _criteria[item.criterion] ?? item.criterion,
                        style: type.titleSmall,
                      ),
                      SelectableText('“${item.excerpt}”'),
                      Text(item.explanation),
                    ],
                  ],
            ],
          ),
        ),
      ],
    );
  }

  Future<void> _openSource(BuildContext context, Uri link) async {
    try {
      if (await launchUrl(link, mode: LaunchMode.externalApplication)) return;
    } on Exception {
      // O Android também pode lançar uma exceção quando não há navegador.
    }
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Não foi possível abrir a fonte.')),
    );
  }
}
