import type { AddonChoice } from '@/trips/lib/addon-pick';
import { addonCopy } from '@/trips/lib/copy';

/** REQ-11223 / REQ-11723: adicionales opcionales con casilla, iguales en la solicitud del viaje y en «Agregar a mi viaje». */
export function AdicionalesOpcionales({ choices, picked, onToggle, money, lang }: { choices: AddonChoice[]; picked: readonly string[]; onToggle: (id: string) => void; money: (n: number) => string; lang: string }) {
    const c = addonCopy(lang);
    return choices.map((a) => (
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
    ));
}
