import type { ClientTask } from "./types";

/** Roteiros de 2027 da Brazilian Gold, para o modo demonstração. No site real vêm do banco (migração 0015). */
export const ROTEIROS_2027: Pick<ClientTask, "title" | "recordFrom" | "publish" | "script">[] = [
  {
    "title": "Meu primeiro ouro do ano",
    "recordFrom": "2027-01-04",
    "publish": "2027-01-08",
    "script": {
      "month": "Janeiro",
      "occasion": "Ano-Novo",
      "steps": [
        {
          "say": "Todo ano você promete se dar um presente. E todo ano fica para depois?",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Este ano, comece por você. Esta peça é em ouro 18k, para usar todos os dias.",
          "do": "Mostre a peça bem perto da câmera e depois no pescoço."
        },
        {
          "say": "Temos opções de parcelamento, sujeitas à aprovação. Clica no link da bio e fala comigo.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Link na bio",
      "prep": "Uma corrente leve e uma agenda",
      "screenText": "Meu primeiro ouro de 2027",
      "bioLink": "Conversa no WhatsApp"
    }
  },
  {
    "title": "Um amor que não desbota",
    "recordFrom": "2027-01-18",
    "publish": "2027-01-25",
    "script": {
      "month": "Fevereiro",
      "occasion": "Valentine’s Day, domingo, 14 de fevereiro",
      "steps": [
        {
          "say": "Flores são lindas. Mas duram uma semana. E depois?",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Neste Valentine’s Day, dê algo que a pessoa vai usar muito depois do dia 14. Olha este anel em ouro 18k.",
          "do": "Afaste as flores e abra a caixinha."
        },
        {
          "say": "Manda este vídeo para quem precisa de uma indireta. Para escolher o presente, o link está na bio.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Envie",
      "prep": "Flores, caixinha e um anel",
      "screenText": "Um presente que fica",
      "bioLink": "Presentes para Valentine’s Day"
    }
  },
  {
    "title": "Fé que se usa todo dia",
    "recordFrom": "2027-03-08",
    "publish": "2027-03-12",
    "script": {
      "month": "Março",
      "occasion": "Páscoa, domingo, 28 de março",
      "steps": [
        {
          "say": "Tem joia que a gente usa pelo brilho. E tem joia que a gente usa pelo significado.",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Nesta Páscoa, presenteie com um símbolo de fé. Este pingente é em ouro 18k.",
          "do": "Segure o pingente na palma da mão, perto da janela."
        },
        {
          "say": "Quer ver outros pingentes? Comente aqui que eu te mando.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Comente aqui",
      "prep": "Um crucifixo ou uma medalha",
      "screenText": "Fé em ouro 18k",
      "bioLink": "Pingentes religiosos"
    }
  },
  {
    "title": "Lista de desejos da mãe",
    "recordFrom": "2027-04-05",
    "publish": "2027-04-09",
    "script": {
      "month": "Abril",
      "occasion": "Preparação para o Dia das Mães",
      "steps": [
        {
          "say": "Mãe, este vídeo é para você mandar para quem precisa de uma dica.",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Um, dois ou três? Qual destas peças você queria ganhar no Dia das Mães?",
          "do": "Mostre uma peça de cada vez e conte com os dedos."
        },
        {
          "say": "Marca aqui quem vai te dar o presente. A gente ajuda a acertar.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Marque",
      "prep": "Três peças diferentes",
      "screenText": "Qual você escolhe? 1, 2 ou 3",
      "bioLink": "Lista de desejos"
    }
  },
  {
    "title": "Ela merece 18k",
    "recordFrom": "2027-04-12",
    "publish": "2027-04-19",
    "script": {
      "month": "Maio",
      "occasion": "Mother’s Day, domingo, 9 de maio",
      "steps": [
        {
          "say": "Sua mãe também fala que não precisa de nada?",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Ela cuida de tudo e de todos. No dia 9 de maio, é a vez dela. Olha esta pulseira em ouro 18k.",
          "do": "Feche a pulseira no pulso, bem devagar."
        },
        {
          "say": "Não deixe para a última hora. Clica no link da bio e escolha o presente dela.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Link na bio",
      "prep": "Uma pulseira e a caixinha",
      "screenText": "Dia 9 de maio é a vez dela",
      "bioLink": "Presentes para mães"
    }
  },
  {
    "title": "Presente de peso",
    "recordFrom": "2027-06-07",
    "publish": "2027-06-11",
    "script": {
      "month": "Junho",
      "occasion": "Father’s Day, domingo, 20 de junho",
      "steps": [
        {
          "say": "Vai dar mais uma camisa para o seu pai este ano?",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Olha esta corrente masculina em ouro 18k. É um presente para ele usar por muitos anos.",
          "do": "Deixe a corrente cair na mão, para mostrar o peso."
        },
        {
          "say": "Qual destas tem a cara do seu pai? Comente aqui que eu te mando os modelos.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Comente aqui",
      "prep": "Uma corrente masculina e uma camisa dobrada",
      "screenText": "Mais uma camisa? Não!",
      "bioLink": "Peças masculinas"
    }
  },
  {
    "title": "Brilho de verão",
    "recordFrom": "2027-06-07",
    "publish": "2027-06-14",
    "script": {
      "month": "Julho",
      "occasion": "Independence Day, domingo, 4 de julho",
      "steps": [
        {
          "say": "Três jeitos fáceis de usar ouro no verão.",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Um: a corrente sozinha. Dois: duas correntes juntas. Três: argola com o cabelo preso.",
          "do": "Mostre cada jeito em você mesma. Pode parar e gravar de novo."
        },
        {
          "say": "Salva este vídeo para copiar depois. As peças estão no link da bio.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Salve",
      "prep": "Duas correntes, argolas e camiseta branca",
      "screenText": "3 jeitos de usar ouro no verão",
      "bioLink": "Correntes e argolas"
    }
  },
  {
    "title": "Comece o Natal agora",
    "recordFrom": "2027-08-09",
    "publish": "2027-08-13",
    "script": {
      "month": "Agosto",
      "occasion": "Sem feriado principal",
      "steps": [
        {
          "say": "Parece cedo para falar de Natal? Para o seu bolso, não é.",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "No layaway, você escolhe a peça hoje, paga aos poucos e recebe quando terminar de pagar.",
          "do": "Coloque a peça na caixinha e escreva um nome na etiqueta."
        },
        {
          "say": "Dá tempo de escolher com calma. Comente aqui que eu te mando como funciona.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Comente aqui",
      "prep": "Uma peça, caixinha e etiqueta",
      "screenText": "Natal resolvido desde agosto",
      "bioLink": "Como funciona o layaway"
    }
  },
  {
    "title": "Você trabalhou por isso",
    "recordFrom": "2027-08-09",
    "publish": "2027-08-16",
    "script": {
      "month": "Setembro",
      "occasion": "Labor Day, segunda, 6 de setembro",
      "steps": [
        {
          "say": "Você trabalhou o ano inteiro. O que você comprou só para você?",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Neste Labor Day, celebre o seu esforço com algo que fica. Esta peça é em ouro 18k.",
          "do": "Coloque a peça em você, olhando no espelho."
        },
        {
          "say": "Me conta aqui: qual foi a sua maior conquista este ano?",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Conte",
      "prep": "Uma peça para usar e um espelho",
      "screenText": "Você trabalhou por isso",
      "bioLink": "Peças para se presentear"
    }
  },
  {
    "title": "Lista VIP Black Friday",
    "recordFrom": "2027-10-04",
    "publish": "2027-10-08",
    "script": {
      "month": "Outubro",
      "occasion": "Preparação para a Black Friday",
      "steps": [
        {
          "say": "Não compre ouro agora! Primeiro, entre na minha lista.",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Quem está na lista VIP vê as peças da Black Friday antes de todo mundo.",
          "do": "Levante só uma ponta do pano. Não mostre tudo."
        },
        {
          "say": "O link está na bio. Coloque seu nome e veja tudo primeiro.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Link na bio",
      "prep": "Uma bandeja com peças e um pano",
      "screenText": "Lista VIP aberta",
      "bioLink": "Cadastro da lista VIP"
    }
  },
  {
    "title": "Black Friday do ouro 18k",
    "recordFrom": "2027-11-08",
    "publish": "2027-11-12",
    "script": {
      "month": "Novembro",
      "occasion": "Black Friday, sexta, 26 de novembro",
      "steps": [
        {
          "say": "Chegou! Estas são as peças da nossa Black Friday.",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Esta é a minha favorita. O preço normal está na tela, e o preço da Black Friday também.",
          "do": "Mostre três peças, uma de cada vez."
        },
        {
          "say": "As peças estão no link da bio. Quando acabar, acabou.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Link na bio",
      "prep": "Três peças e os preços reais",
      "screenText": "Preço normal e preço da Black Friday",
      "bioLink": "Seleção Black Friday"
    }
  },
  {
    "title": "O presente que fica",
    "recordFrom": "2027-12-06",
    "publish": "2027-12-10",
    "script": {
      "month": "Dezembro",
      "occasion": "Natal, sábado, 25 de dezembro",
      "steps": [
        {
          "say": "Você lembra o que ganhou no Natal passado?",
          "do": "Olhe para a câmera, com o rosto e os ombros aparecendo."
        },
        {
          "say": "Alguns presentes a gente esquece. Este fica. Olha que lindo em ouro 18k.",
          "do": "Abra a caixinha devagar, virada para a câmera."
        },
        {
          "say": "Comente aqui que eu te mando o que ainda chega antes do Natal.",
          "do": "Volte a olhar para a câmera e sorria no final."
        }
      ],
      "cta": "Comente aqui",
      "prep": "Caixinha, laço e uma peça",
      "screenText": "O presente que fica",
      "bioLink": "Presentes de Natal e prazos"
    }
  }
];
