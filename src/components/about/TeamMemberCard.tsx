/** REQ-11262: tarjeta de socio como los referentes: foto circular arriba, nombre y cargo centrados; todas a la misma altura. */
export function TeamMemberCard({ name, role, photo }: { name: string; role: string; photo: string | null }) {
  return (
    <div className="flex h-full flex-col items-center rounded-2xl border border-[#008DFF]/45 bg-[#0E1A40] px-6 py-8 text-center">
      {photo ? (
        <img src={photo} alt={name} width={600} height={600} loading="lazy" className="h-40 w-40 rounded-full object-cover ring-2 ring-[#008DFF]/60 md:h-44 md:w-44" />
      ) : null}
      <h3 className="font-display mt-5 flex items-center justify-center text-lg font-bold leading-snug text-white sm:min-h-[3.5rem]">{name}</h3>
      <p className="mt-1 text-[15px] font-medium text-[#EAF54F]">{role}</p>
    </div>
  );
}
