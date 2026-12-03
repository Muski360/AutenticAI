# Diagrama entidade-relacionamento — AutenticAI

Este modelo reúne histórico, planos e consumo diário. A tabela de usuários pertence ao Supabase Auth, com acesso por Google ou e-mail e senha. [Migração do histórico](../system/backend/supabase/migrations/20261119000000_historico.sql) · [Migração de planos e cotas](../system/backend/supabase/migrations/20261203000000_planos_e_cotas.sql) · [Migração de configurações](../system/backend/supabase/migrations/20261203000100_configuracoes.sql)

```mermaid
erDiagram
    AUTH_USERS ||--o{ ANALISES : realiza
    AUTH_USERS ||--o| PLANOS_CONTA : possui
    AUTH_USERS ||--o{ CONSUMO_DIARIO : registra
    ANALISES ||--o{ AFIRMACOES : apresenta
    ANALISES ||--o{ FONTES : consulta
    AFIRMACOES ||--o{ AFIRMACAO_FONTES : referencia
    FONTES ||--o{ AFIRMACAO_FONTES : fundamenta

    AUTH_USERS {
        uuid id PK
    }
    PLANOS_CONTA {
        uuid usuario_id PK,FK
        text plano
        timestamptz ativado_em
    }
    CONSUMO_DIARIO {
        uuid usuario_id PK,FK
        date dia PK
        bigint quantidade
    }
    CONSUMO_DIARIO_IP {
        text ip_hash PK
        date dia PK
        integer quantidade
    }
    ANALISES {
        uuid id PK
        uuid usuario_id FK
        text texto_analisado
        text indicios_ia
        jsonb analise_ia
        text limitacao
        timestamptz criada_em
    }
    AFIRMACOES {
        uuid analise_id PK,FK
        integer ordem PK
        text texto
        text classificacao
        text justificativa
    }
    FONTES {
        uuid analise_id PK,FK
        integer ordem PK
        text titulo
        text url
    }
    AFIRMACAO_FONTES {
        uuid analise_id PK,FK
        integer afirmacao_ordem PK,FK
        integer fonte_ordem PK,FK
    }
```

## Como ler o modelo

- **Usuário:** identificado pelo ID de `auth.users` do Supabase. Um usuário pode realizar várias análises.
- **Análise:** guarda o texto enviado ou extraído da imagem, os indícios de IA e a data. O campo opcional `analise_ia` contém pontuação heurística, conclusão e evidências. O campo textual `indicios_ia` preserva a compatibilidade com os clientes e registros anteriores.
- **Afirmação:** registra o texto identificado, sua classificação e justificativa. Uma análise pode ter várias afirmações.
- **Fonte:** registra título e endereço de uma fonte retornada para a análise. Uma afirmação pode usar várias fontes, e uma fonte pode fundamentar várias afirmações da mesma análise; a tabela de ligação registra essas relações.

As políticas do banco restringem o histórico ao dono. A exclusão de uma análise remove suas afirmações, fontes e vínculos. A chave composta vincula afirmações e fontes somente dentro da mesma análise.

O texto extraído de um print pode ser salvo no histórico; a imagem original não é armazenada permanentemente. Uma análise pode não ter afirmações, fontes ou indícios de IA quando não houver conteúdo ou evidências suficientes.

Uma conta sem registro em `planos_conta` usa o Gratuito. O consumo por conta é registrado por dia. A tabela de IP registra o HMAC do endereço e o total diário compartilhado, sem vínculo direto com uma conta. A exclusão de uma análise não altera o consumo. O Worker reserva a cota em transação antes de chamar os provedores. A leitura do plano usa RLS, e a reserva e a ativação usam credencial de servidor. [Planos e cotas](../system/backend/README.md#planos-e-cotas)

O nome e a preferência de confirmação ficam nos metadados do usuário no Supabase Auth. `ativado_em` registra novas ativações do Plus e pode estar vazio em ativações anteriores. A função de utilização agrega os registros diários da conta autenticada para hoje, mês e total. Os períodos usam o horário de Brasília.
