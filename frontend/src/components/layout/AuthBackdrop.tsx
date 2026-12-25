import { getFixture } from '@krikbuzz/shared';
import { CompactScore } from '@/components/scoreboard/CompactScore';
import { StadiumScene } from '@/components/scoreboard/StadiumScene';
import { useMatchStore } from '@/store/matchStore';

/** The stadium behind the login and signup forms, with the live score on wide screens. */
export function AuthBackdrop() {
  const state = useMatchStore((store) => store.state);
  const teamId = state?.innings.at(-1)?.battingTeam ?? getFixture(1).first.id;
  return (
    <>
      <StadiumScene teamId={teamId} className="-top-21 sm:-top-23" />
      <div className="hidden lg:block">
        <p className="font-display text-6xl leading-[1.05] font-bold tracking-tight">Every ball.<br />Every moment.<br />Every fan.</p>
        {state && <div className="mt-10 max-w-xl [&_ol]:hidden"><CompactScore state={state} /></div>}
      </div>
    </>
  );
}
