/**
 * helpContent.jsx
 * ---------------
 * The guidance shown behind each "?" in the UI, kept in one place so the same
 * explanation cannot drift between the screen that collects a number and the
 * screen that displays it.
 *
 * The full write-up lives in docs/ESTIMATION-GUIDE.md; these are the parts a
 * user needs at the moment they are filling in the box.
 */
import { HelpTable, GuideLink } from './HelpPopover';

/* ---------------------------------------------------------------- TASKS */
export const STORY_POINTS_HELP = (
  <>
    <p>
      <strong>Not hours.</strong> A story point is a <em>relative size</em> — effort, complexity and how much
      you don't yet know — measured against other tasks, never on its own.
    </p>
    <HelpTable
      headers={['Points', 'Meaning']}
      rows={[
        ['1', 'Trivial, no thinking required'],
        ['2', 'Small and fully understood'],
        ['3', 'Normal task, no unknowns'],
        ['5', 'Needs some design thought first'],
        ['8', 'Large, with real unknowns'],
        ['13', 'Too big — split it before the sprint'],
      ]}
    />
    <p>
      The gaps widen on purpose: the bigger a task is, the less precisely anyone can size it, so 11 and 12 do
      not exist on the scale.
    </p>
    <p>
      <strong>Prefer not to pick numbers?</strong> Size the task XS–XL by comparison, then convert once:
      XS&nbsp;1, S&nbsp;2, M&nbsp;3, L&nbsp;5, XL&nbsp;8. Anything you'd call XXL should be split.
    </p>
    <GuideLink />
  </>
);

export const REQUIRED_SKILLS_HELP = (
  <>
    <p>
      Comma separated, lower case, e.g. <span className="font-mono text-xs">python,sql</span>.
    </p>
    <p>
      These are matched against each developer's skills to produce the assignment suggestion — a task with no
      required skills gives every developer the same neutral skill score, so the suggestion falls back to who
      has spare capacity.
    </p>
  </>
);

/* ----------------------------------------------------------------- TEAM */
export const CAPACITY_HELP = (
  <>
    <p>
      Story points this developer finishes in one sprint <em>when available full time</em>. Don't guess it —
      take the <strong>average points they actually completed over the last 3 sprints</strong>.
    </p>
    <p>
      <strong>No history yet?</strong> Give everyone the same starting number, run one sprint, then replace it
      with what really happened. Velocity only settles after two or three sprints.
    </p>
    <p className="rounded-md border border-ink-200 bg-ink-50 px-3 py-2 text-xs">
      Setting this too high makes the person look free on the Workload screen, and the assignment feature will
      keep suggesting them for work they cannot finish.
    </p>
    <GuideLink />
  </>
);

export const AVAILABILITY_HELP = (
  <>
    <p>
      The share of the sprint this developer is actually on this project. You count this on a calendar — there
      is no judgement involved.
    </p>
    <p className="rounded-md border border-ink-200 bg-ink-50 px-3 py-2 font-mono text-xs">
      availability = available working days ÷ sprint working days
    </p>
    <HelpTable
      rows={[
        ['10 days', 'sprint length (2 weeks)'],
        ['− 2 days', 'annual leave'],
        ['− 2 days', 'committed to another project'],
        ['= 6 days', 'available → 6 ÷ 10 = 0.6'],
      ]}
    />
    <p>
      Subtract leave, public holidays and days promised elsewhere. Do <strong>not</strong> subtract normal
      meetings and email — capacity already accounts for those, and subtracting twice makes everyone look
      busier than they are.
    </p>
    <GuideLink />
  </>
);

export const EFFECTIVE_CAPACITY_HELP = (
  <>
    <p>
      Every utilisation percentage in this system is measured against{' '}
      <strong>capacity × availability</strong>, not against capacity alone.
    </p>
    <p>
      That is why two developers carrying the same points can sit at very different percentages — the one who
      is only here 60% of the time has a smaller denominator.
    </p>
    <p>The same figure is 35% of the assignment score, through the "spare capacity" term.</p>
    <GuideLink />
  </>
);

/* -------------------------------------------------------------- SPRINTS */
export const PLANNED_POINTS_HELP = (
  <>
    <p>
      The total story points of the tasks committed at sprint planning. Add the tasks first, then total them —
      this is arithmetic, not an estimate.
    </p>
    <p>
      <strong>How much to commit</strong> is the real decision, and the answer is the team's velocity: the
      points they actually completed last sprint.
    </p>
    <p className="rounded-md border border-ink-200 bg-ink-50 px-3 py-2 text-xs">
      Committing well above last sprint's velocity is exactly the pattern the risk model was trained to flag —
      the sprint starts out at-risk before anyone writes a line of code.
    </p>
    <GuideLink />
  </>
);

/* ------------------------------------------------------------- WORKLOAD */
export const UTILISATION_HELP = (
  <>
    <p className="rounded-md border border-ink-200 bg-ink-50 px-3 py-2 font-mono text-xs">
      utilisation = assigned points ÷ (capacity × availability)
    </p>
    <HelpTable
      headers={['Utilisation', 'Level']}
      rows={[
        ['over 115%', 'Overloaded — raises an alert'],
        ['85–115%', 'At capacity'],
        ['50–85%', 'Balanced'],
        ['under 50%', 'Underutilised'],
      ]}
    />
    <p>
      The dashed line on each bar marks 100% of capacity. If a figure looks wrong, the cause is almost always
      the developer's capacity or availability on the Team screen, not the tasks.
    </p>
    <GuideLink />
  </>
);

export const IMBALANCE_HELP = (
  <>
    <p>
      How evenly work is spread: the standard deviation of the team's utilisations divided by their mean.
      <strong> 0 is perfectly even</strong>, and 1 is extremely uneven.
    </p>
    <p>
      It is deliberately independent of how busy the team is overall — a team where everyone sits at 120%
      scores well on balance while still being overloaded.
    </p>
  </>
);

/* -------------------------------------------------------------- REPORTS */
export const BURNOUT_HELP = (
  <>
    <p>
      Burnout looks for <strong>sustained</strong> overload across the last four sprints, not one busy week.
      The score combines consecutive sprints over capacity, average utilisation, overtime hours and whether
      the completion rate is falling.
    </p>
    <p className="rounded-md border border-ink-200 bg-ink-50 px-3 py-2 text-xs">
      This report reads the history recorded per sprint in <span className="font-mono">developer_sprint_stat</span>,
      <strong> not</strong> the capacity and availability on the Team screen. Changing those does not change
      these scores.
    </p>
    <p>
      A developer with no recorded sprint history is left out of the report entirely — which is why someone
      added recently will not appear here yet.
    </p>
  </>
);

/* --------------------------------------------------------- PRIORITIES */
export const ASSIGNMENT_HELP = (
  <>
    <p>The suggested developer comes from a transparent weighted score, not a trained model:</p>
    <HelpTable
      rows={[
        ['50%', 'skill match against the task’s required skills'],
        ['35%', 'spare capacity after taking this task on'],
        ['15%', 'prior experience with this type of task'],
      ]}
    />
    <p>
      Higher-priority tasks are matched first, and each suggestion adds to that developer's running load, so
      the whole sprint does not pile onto one person.
    </p>
  </>
);
