import { getFixture } from '@krikbuzz/shared';
import { CompactScore } from '@/components/scoreboard/CompactScore';
import { StadiumScene } from '@/components/scoreboard/StadiumScene';
import { FanShirt } from '@/components/ui/FanShirt';
import { useMatchStore } from '@/store/matchStore';

/** The stadium behind the login and signup forms, with the live score on wide screens. `shirtName` is null where there is no name to print. */
export function AuthBackdrop({ shirtName }: { shirtName: string | null }) {
  const state = useMatchStore((store) => store.state);
  const teamId = state?.innings.at(-1)?.battingTeam ?? getFixture(1).first.id;
  return (
    <>
      <StadiumScene teamId={teamId} className="-top-21 sm:-top-23" />
      <div aria-hidden className="pointer-events-none absolute -top-23 left-1/2 -z-10 hidden h-[51rem] w-screen -translate-x-1/2 bg-linear-to-r from-night/80 to-transparent to-65% mask-b-from-55% lg:block" />
      <div className="hidden min-w-0 lg:block">
        <div className="flex max-w-2xl items-center justify-between gap-6">
          <p className="font-display text-6xl leading-[1.05] font-bold tracking-tight whitespace-nowrap xl:text-7xl">Every ball.<br />Every moment.<br />Every fan.</p>
          {shirtName !== null && <FanShirt name={shirtName} className="size-52 max-xl:hidden" />}
        </div>
        {state && <div className="mt-10 max-w-2xl [&_ol]:hidden"><CompactScore state={state} /></div>}
      </div>
    </>
  );
}
