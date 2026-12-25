import { getTeam } from '@krikbuzz/shared';
import { CompactScore } from '@/components/scoreboard/CompactScore';
import { StadiumScene } from '@/components/scoreboard/StadiumScene';
import { useMatchStore } from '@/store/matchStore';

/** The stadium behind the login and signup forms, with the live score on wide screens. */
export function AuthBackdrop() {
  const state = useMatchStore((store) => store.state);
  const innings = state?.innings.at(-1);
  return (
    <>
      <StadiumScene color={innings ? getTeam(innings.battingTeam).color : '#00d68f'} className="-top-28 h-[max(44rem,calc(100dvh-4rem))] lg:-top-12" />
      <div className="hidden lg:block">
        <p className="font-display text-6xl leading-[1.05] font-bold tracking-tight">Every ball.<br />Every moment.<br />Every fan.</p>
        {state && <div className="mt-10 max-w-xl [&_ol]:hidden"><CompactScore state={state} /></div>}
      </div>
    </>
  );
}
