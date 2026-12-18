<div align="center">
  <img src="./icon-192.png" alt="Logo EVOLUA" width="96">

  # EVOLUA

  **Um pouco melhor a cada dia.**

  Aplicativo pessoal de organização, acompanhamento de metas e desenvolvimento integral.

  ![Versão](https://img.shields.io/badge/versão-1.5.3-254b38?style=flat-square)
  ![Plataforma](https://img.shields.io/badge/plataforma-PWA-254b38?style=flat-square)
  ![Hospedagem](https://img.shields.io/badge/hospedagem-GitHub%20Pages-254b38?style=flat-square)

  [Acessar o EVOLUA](https://staelrichard.github.io/evolua/)
</div>

---

## Sobre o projeto

O **EVOLUA** nasceu com o objetivo de reunir, em um único lugar, ferramentas que ajudam a desenvolver hábitos, acompanhar o progresso pessoal e tomar decisões mais conscientes ao longo do tempo.

O aplicativo foi desenvolvido para uso individual, com interface responsiva, tema claro e escuro e acesso pelo computador ou smartphone. A proposta é manter uma infraestrutura gratuita, respeitando as cotas dos serviços utilizados.

## Funcionalidades

| Área | Recursos |
| --- | --- |
| **Início** | Dashboard pessoal, metas anuais e indicadores de evolução. |
| **Treinos** | Registro de atividades, fichas de musculação e corrida, e programação semanal. |
| **Peso e medidas** | Histórico de pesagens, medidas corporais e comparação visual por silhueta ilustrativa. |
| **Leituras** | Biblioteca, pesquisa, filtros por status, progresso em páginas, cronômetro e Pomodoro. |
| **Devocional** | Registro diário, motivos de oração fixáveis, modo de concentração em tela cheia, consulta bíblica NVI quando habilitada e exportação semanal em PDF. |
| **Finanças** | Receitas, contas, gastos, cartões, empréstimos, dívidas, antecipações, planejamento e relatórios em PDF. |
| **Relatórios** | Indicadores mensais e comparação da evolução ao longo do tempo. |
| **Configurações** | Metas pessoais, autenticação, dispositivos autorizados e preferências do aplicativo. |

## Dashboard financeiro

A versão 1.5.3 amplia o acompanhamento financeiro com:

- Distribuição visual de despesas e gastos por categoria.
- Comparação entre receitas e despesas conhecidas.
- Quantidade de contratos acompanhados, quitados e pendentes.
- Progresso das parcelas e faturas registradas.
- Estimativa da última competência pendente de cada contrato ou cartão.
- Projeção dos compromissos conhecidos dos próximos 12 meses.
- Histórico de entradas e saídas confirmadas dos últimos seis meses.

As estimativas dependem dos registros fornecidos pelo usuário e não representam saldos bancários nem garantias de quitação.

## Tecnologias

- **HTML, CSS e JavaScript:** interface e lógica do aplicativo.
- **GitHub Pages:** publicação do frontend estático.
- **Google Apps Script:** API e automações do backend.
- **Google Sheets:** armazenamento dos dados pessoais.
- **Firebase Authentication:** login com Google.
- **Firebase Cloud Messaging:** notificações push em dispositivos autorizados.
- **Progressive Web App (PWA):** instalação em dispositivos compatíveis.

```mermaid
flowchart TD
    A["EVOLUA · GitHub Pages"] --> B["Firebase Authentication"]
    A -->|Requisições autenticadas| C["Google Apps Script"]
    C --> D["Google Sheets privado"]
    C --> E["Firebase Cloud Messaging"]
    E --> F["Dispositivos autorizados"]
```

## Privacidade e acesso

O endereço do aplicativo é público, mas o acesso aos registros pessoais é restrito à conta autorizada pelo backend.

Este repositório contém o frontend do EVOLUA. A planilha, o backend e as credenciais privadas são mantidos separadamente. A criação de uma instalação independente exige recursos próprios, sem compartilhar dados ou credenciais de outra instalação.

O envio de notificações depende das permissões concedidas pelo usuário e da compatibilidade do dispositivo. A consulta automática de textos bíblicos depende de integração e licença autorizadas.

## Histórico de evolução

| Versão | Principais melhorias |
| --- | --- |
| **1.2** | Estrutura do aplicativo, metas, autenticação e painel pessoal. |
| **1.3** | Aprimoramentos no devocional e no acompanhamento de leituras. |
| **1.4** | Notificações, melhorias da experiência de uso e refinamentos visuais. |
| **1.4.3** | Seleção de referência bíblica e integração opcional com NVI. |
| **1.4.4** | Medidas corporais individualizadas e visualização de evolução. |
| **1.5.0** | Módulo de finanças pessoais, planejamento e exportação em PDF. |
| **1.5.1** | Contratos de dívida, parcelas variáveis e descontos por antecipação. |
| **1.5.2** | Fichas e agenda de treinos de musculação e corrida. |
| **1.5.3** | Dashboard financeiro, gráficos e projeções de compromissos. |

---

<div align="center">
  <strong>EVOLUA</strong>

  Desenvolvido para acompanhar a jornada de evolução pessoal.
</div>
