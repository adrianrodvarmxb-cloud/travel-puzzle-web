import type { AddonChoice } from '@/trips/lib/addon-pick';
import { addonCopy } from '@/trips/lib/copy';

/** REQ-11223 / REQ-11723: adicionales opcionales con casilla, iguales en la solicitud del viaje y en «Agregar a mi viaje». */
export function AdicionalesOpcionales({ choices, picked, onToggle, money, lang }: { choices: AddonChoice[]; picked: readonly string[]; onToggle: (id: string) => void; money: (n: number) => string; lang: string }) {
    const c = addonCopy(lang);
    const row = (a: AddonChoice) => (
        <label key={a.id} data-adicional-panel={a.id} className="flex items-start gap-2 text-sm text-white">
            <input type="checkbox" className="mt-1" checked={picked.includes(a.id)} onChange={() => onToggle(a.id)} />
            <span>
                {a.name}
                <span className="block text-xs text-[#C9D6F5]">
                    {a.price === null ? c.quote : `${a.from ? `${c.from} ` : ''}${money(a.price)} ${a.perPerson ? c.perPerson : c.perGroup}`}
                    {a.condition ? ` · ${a.condition}` : ''}
                </span>
            </span>
        </label>
    );
    // REQ-12425: las extensiones van plegadas para no alargar la lista (revelación progresiva, NN/g).
    const ext = choices.filter((a) => a.id.startsWith('ext-'));
    return (
        <>
            {choices.filter((a) => !a.id.startsWith('ext-')).map(row)}
            {ext.length > 0 && (
                <details data-extensiones>
                    <summary className="cursor-pointer py-3 text-sm font-semibold text-white">{c.extensions} ({ext.length})</summary>
                    <div className="space-y-2">{ext.map(row)}</div>
                </details>
            )}
        </>
    );
}
