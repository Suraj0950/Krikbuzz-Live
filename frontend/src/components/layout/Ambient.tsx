/** Soft light in the colours of the two teams, behind every page. It stays still: moving it repaints the whole page on every frame. */
export const Ambient = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 -z-20 overflow-hidden">
    <div className="absolute -inset-[20%] bg-[radial-gradient(42rem_34rem_at_18%_30%,color-mix(in_oklab,var(--team)_34%,transparent),transparent_70%),radial-gradient(44rem_36rem_at_84%_64%,color-mix(in_oklab,var(--rival)_27%,transparent),transparent_70%),radial-gradient(40rem_30rem_at_46%_92%,rgb(0_214_143/0.13),transparent_70%)]" />
  </div>
);
