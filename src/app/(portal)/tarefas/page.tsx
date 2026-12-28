"use client";

import { ListChecks } from "lucide-react";
import { useStore } from "@/lib/store";
import { Empty, Group, PageHeader } from "@/components/kit";
import { Storyboard, TaskItem, useClientTasks } from "@/components/tasks";

const BEFORE = ["Limpe a lente do celular.", "Fique de frente para uma janela.", "Deixe o celular em pé, na altura dos olhos.", "Desligue a TV, a música e o ventilador."];
const TALKING = ["Fale como fala com uma cliente na loja.", "Não precisa decorar. Troque palavras se quiser.", "Grave cada parte duas vezes.", "Espere dois segundos antes e depois de falar."];

function Tips({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="text-[14px] font-medium">{title}</h3>
      <ul className="mt-2 space-y-1.5 text-[14px] text-label-2">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

export default function TarefasPage() {
  const { me, client } = useStore();
  const tasks = useClientTasks();
  if (!me || !client) return null;
  if (tasks.length === 0) return <Empty icon={<ListChecks />} title="Nenhuma tarefa por aqui" text="Quando a agência deixar um roteiro para gravar, ele aparece nesta aba." />;

  const done = tasks.filter((t) => t.doneAt).length;
  const next = tasks.find((t) => !t.doneAt);
  const isAgency = me.role === "agency";

  return (
    <>
      <PageHeader
        title="Tarefas"
        subtitle={
          isAgency
            ? `Os vídeos que ${client.name} vai gravar em 2027. O check aparece aqui quando o cliente marca.`
            : "Um vídeo por mês, de 20 a 30 segundos. Abra o roteiro, grave e marque quando terminar."
        }
      />

      <div className="mb-10">
        <p className="text-[15px]">
          <span className="font-medium tabular-nums">
            {done} de {tasks.length}
          </span>{" "}
          <span className="text-label-2">{done === tasks.length ? "vídeos gravados. Tudo pronto!" : "vídeos gravados"}</span>
        </p>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-fill-2" role="progressbar" aria-label="Vídeos gravados" aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={done}>
          <div className="h-full rounded-full bg-ok transition-[width] duration-500" style={{ width: `${(done / tasks.length) * 100}%` }} />
        </div>
      </div>

      <Group>
        {tasks.map((t) => (
          <TaskItem key={t.id} task={t} defaultOpen={t.id === next?.id} />
        ))}
      </Group>

      <section className="mt-14">
        <h2 className="text-[22px] font-medium tracking-[-0.025em]">Como gravar</h2>
        <p className="mt-2 max-w-[60ch] text-[15px] text-label-2">
          Todo vídeo tem três partes. Grave uma parte de cada vez. Se errar, respire e repita só aquela frase. A edição junta tudo.
        </p>
        <div className="mt-7">
          <Storyboard
            month="Junho"
            steps={[
              { title: "Olhe para a câmera e diga a primeira frase." },
              { title: "Traga a peça para perto e fale dela." },
              { title: "Diga o próximo passo: abrir o link da bio, comentar ou enviar o vídeo." },
            ]}
          />
        </div>
        <div className="mt-10 grid gap-8 sm:grid-cols-2">
          <Tips title="Antes de gravar" items={BEFORE} />
          <Tips title="Na hora de falar" items={TALKING} />
        </div>
        <div className="mt-8 max-w-[70ch] space-y-4 border-t border-hairline pt-6 text-[14px] leading-relaxed text-label-2">
          <p>
            <strong className="font-medium text-label">Envio:</strong> mande os vídeos no mesmo dia da gravação, sem cortes e sem filtro.
          </p>
          <p>
            <strong className="font-medium text-label">Sobre o parcelamento:</strong> diga “temos opções de parcelamento, sujeitas à aprovação”. Só fale “em até 18 meses” depois que o parceiro confirmar as condições. Nesse caso, o
            vídeo precisa mostrar um exemplo com preço, entrada, parcelas e APR.
          </p>
          <p>
            <strong className="font-medium text-label">Link da bio:</strong> trocar o destino no dia da publicação. Quem chegar pelo WhatsApp recebe resposta no mesmo dia: “Oi! Que bom que você chamou. Qual peça você procura, para
            quando e em qual faixa de valor?”
          </p>
        </div>
      </section>
    </>
  );
}
