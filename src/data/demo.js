import { addDaysISO, monthsAgoISO } from '../lib/format.js'

const img = (id, w = 1600) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`

export const DEFAULT_COVERS = {
  memories:
    'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=1600&q=80',
  evolution:
    'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&w=1600&q=80',
  childhood:
    'https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=1600&q=80',
}

let uidCounter = 0
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${++uidCounter}`

export function seedTimelines() {
  // Theo nasceu há ~14 meses em relação a "hoje" — as datas são calculadas na seed.
  const theoBirth = monthsAgoISO(14)

  return [
    {
      id: 'demo-lucas-clara',
      title: 'Nossa Jornada — Lucas & Clara',
      subtitle: 'Quatro capítulos, um só caminho. Da beira do rio ao céu da serra.',
      mode: 'memories',
      pin: null,
      cover: img('photo-1516589178581-6cd7833ae3b2'),
      createdAt: '2023-03-01',
      moments: [
        {
          id: 'm-lc-1',
          date: '2023-03-12',
          title: 'Chegamos ao Porto',
          place: 'Porto, Portugal',
          description:
            'As casas coloridas à beira do rio, o cheiro do mar e a primeira tarde sem pressa em meses. Foi ali, entre um pastel e outro, que decidimos que aquela viagem seria o começo de uma tradição: registrar tudo, com calma.',
          image: img('photo-1555881400-74d7acaacd8b'),
          music: {
            title: 'Golden Hour',
            artist: 'JVKE',
            url: 'https://open.spotify.com/search/Golden%20Hour%20JVKE',
          },
          messages: [
            {
              id: 'msg-lc-1',
              author: 'Clara',
              text: 'Esse dia mudou tudo. Que venham os próximos capítulos.',
              at: '2023-03-12',
            },
          ],
        },
        {
          id: 'm-lc-2',
          date: '2023-07-08',
          title: 'O verão em que o tempo parou',
          place: 'Algarve, Portugal',
          description:
            'Uma semana de pés na areia e pores do sol que pareciam durar uma hora. Voltamos bronzeados, descansados e com a certeza de que as melhores conversas acontecem sem sinal de celular.',
          image: img('photo-1507525428034-b723cf961d3e'),
          images: [
            img('photo-1507525428034-b723cf961d3e'),
            img('photo-1519046904884-53103b34b206'),
          ],
          music: {
            title: 'Sunset Lover',
            artist: 'Petit Biscuit',
            url: 'https://open.spotify.com/search/Sunset%20Lover%20Petit%20Biscuit',
          },
        },
        {
          id: 'm-lc-3',
          date: '2024-02-14',
          title: 'Um fim de semana em Paris',
          place: 'Paris, França',
          description:
            'Dia dos namorados do jeito que sempre sonhamos: café na calçada, o rio Sena ao entardecer e aquele friozinho bom de fevereiro. Ela disse que Paris é clichê. Depois da foto, concordou que alguns clichês são perfeitos.',
          image: img('photo-1502602898657-3e91760cbb34'),
          music: {
            title: 'La Vie En Rose',
            artist: 'Édith Piaf',
            url: 'https://open.spotify.com/search/La%20Vie%20En%20Rose%20Edith%20Piaf',
          },
        },
        {
          id: 'm-lc-4',
          date: '2024-09-21',
          title: 'Onde o céu parecia mais perto',
          place: 'Serra da Estrela, Portugal',
          description:
            'Subimos só para ver o nascer do sol e ficamos até o almoço. A foto não mostra, mas foi aqui que combinamos a próxima década: mais viagens curtas, mais fins de semana sem roteiro e um álbum novo a cada ano.',
          image: img('photo-1506905925346-21bda4d32df4'),
          music: {
            title: 'Holocene',
            artist: 'Bon Iver',
            url: 'https://open.spotify.com/search/Holocene%20Bon%20Iver',
          },
        },
      ],
    },
    {
      id: 'demo-mariana',
      title: 'Acompanhamento Ortodôntico — Paciente Mariana',
      subtitle: 'Evolução clínica documentada etapa a etapa, da avaliação ao refinamento.',
      mode: 'evolution',
      pin: '1234',
      cover: img('photo-1588776814546-1ffcf47267a5'),
      createdAt: '2025-01-10',
      moments: [
        {
          id: 'm-mr-1',
          date: '2025-01-15',
          title: 'Avaliação inicial',
          place: 'Etapa 00 — Avaliação',
          description:
            'Primeira consulta completa: exames, fotografias intraorais e conversa sobre objetivos. O plano foi desenhado junto com a paciente, com prazos realistas e revisões a cada seis semanas.',
          image: img('photo-1494790108377-be9c29b29330', 1200),
          technicalNote:
            'Moldagem digital, radiografia panorâmica e cefalometria. Plano aprovado: alinhadores invisíveis, 18 etapas previstas.',
        },
        {
          id: 'm-mr-2',
          date: '2025-04-10',
          title: 'Mês 03 — Alinhamento',
          place: 'Mês 03 — Alinhamento',
          description:
            'Arraste o controle para comparar o antes e o depois desta etapa. A mordida já responde bem ao tratamento e o alinhamento frontal é visivelmente mais harmônico.',
          image: img('photo-1494790108377-be9c29b29330', 1200),
          beforeImage: img('photo-1494790108377-be9c29b29330', 1200),
          afterImage: img('photo-1494790108377-be9c29b29330', 1200),
          beforeFilter: 'saturate(.5) sepia(.22) brightness(.9)',
          technicalNote:
            'Troca para alinhadores da etapa 07. Uso médio registrado: 21h/dia. Sem ajustes de attachments nesta fase.',
        },
        {
          id: 'm-mr-3',
          date: '2025-08-22',
          title: 'Mês 06 — Refino e clareamento',
          place: 'Etapa 06 — Refinamento',
          description:
            'Etapa de refinamento com novos escaneamentos e início do clareamento supervisionado. O sorriso já reflete o resultado planejado na avaliação inicial.',
          image: img('photo-1531746020798-e6953c6e8e04', 1200),
          technicalNote:
            'Novo escaneamento para placas de refinamento (etapas 19–22). Clareamento com moldeiras, sessões de 1h por 10 dias.',
        },
      ],
    },
    {
      id: 'demo-theo',
      title: 'Diário do Theo — Primeiro Ano',
      subtitle: 'Os primeiros 365 dias do nosso pequeno, registrados com calma e carinho.',
      mode: 'childhood',
      pin: null,
      childName: 'Theo',
      childBirthDate: theoBirth,
      cover: img('photo-1519689680058-324335c77eba'),
      createdAt: theoBirth,
      moments: [
        {
          id: 'm-th-1',
          date: addDaysISO(theoBirth, 62),
          title: 'O primeiro sorriso',
          place: 'Em casa — São Paulo',
          description:
            'Depois de semanas de chorinhos sem explicação, ele sorriu de verdade olhando para a mamãe. Não foi gases — a vovó confirmou com um grito de alegria do outro lado da sala.',
          image: img('photo-1544126592-807ade215a0b', 1200),
          milestone: 'Primeiro Sorriso',
          messages: [
            {
              id: 'msg-th-1',
              author: 'Vovó Helena',
              text: 'Que lindo ele está! Um sorriso que ilumina a casa inteira.',
              at: addDaysISO(theoBirth, 63),
            },
          ],
        },
        {
          id: 'm-th-2',
          date: addDaysISO(theoBirth, 190),
          title: 'Sentou sozinho pela primeira vez',
          place: 'Tapete da sala — São Paulo',
          description:
            'Deitado de bruços por meses, hoje ele sentou, olhou em volta como quem finalmente entendeu o mundo e aplaudiu. A gente aplaudiu junto, claro.',
          image: img('photo-1491013516836-7db643ee125a', 1200),
          milestone: null,
        },
        {
          id: 'm-th-3',
          date: addDaysISO(theoBirth, 335),
          title: 'Os primeiros passos',
          place: 'Corredor de casa — São Paulo',
          description:
            'Três passinhos do sofá até o papai, com os bracinhos abertos e uma concentração de atleta olímpico. Caiu sentado logo depois — e riu, como se soubesse que cair também faz parte.',
          image: img('photo-1503454537195-1dcabb73ffb9', 1200),
          images: [
            img('photo-1503454537195-1dcabb73ffb9', 1200),
            img('photo-1472162072942-cd5147eb3902', 1200),
          ],
          milestone: 'Primeiros Passos',
          messages: [
            {
              id: 'msg-th-3',
              author: 'Tia Renata',
              text: 'Três passinhos e um mergulho de felicidade. Orgulho da tia!',
              at: addDaysISO(theoBirth, 336),
            },
          ],
        },
        {
          id: 'm-th-4',
          date: addDaysISO(theoBirth, 365),
          title: 'Um ano do Theo',
          place: 'Chácara da família — Cotia',
          description:
            'Um ano inteiro cabe numa foto só se a foto for essa: o bolo, os balões e ele, no meio de todo mundo que o ama. Obrigado, filho, pelo melhor ano das nossas vidas.',
          image: img('photo-1555252333-9f8e92e65df9', 1200),
          milestone: 'Aniversário',
        },
      ],
    },
  ]
}