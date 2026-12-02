// Format of docs/pipeline-readings.local.js, the pipeline scoreboard's readings (made-up numbers).
// Copy it to pipeline-readings.local.js, which is gitignored: real readings stay off the public repository.
// Counts are copied by hand from Create's Weekly return page; weeks are UTC ISO weeks.
window.PIPELINE_READINGS = {
  asOf: "2026-01-14",
  ownDevices: 2, // the owner's own devices, taken off each week's active and "also played" counts
  note: "",
  weeks: [
    // active: Weekly return, active devices. alsoPlayedWeekBefore: devices that also played the week before.
    // newDevices, newThroughSharedLink: the New devices table. inProgress: the week isn't over yet.
    { week: "2026-W01", active: 40, newDevices: 25, newThroughSharedLink: 6 },
    {
      week: "2026-W02",
      active: 52,
      alsoPlayedWeekBefore: 20,
      newDevices: 30,
      newThroughSharedLink: 9,
      inProgress: true,
    },
  ],
  cohorts: [
    // Cohort retention as counts: activeInWeek[0] = the first week, [1] = a week later, and so on.
    { firstPlayedWeek: "2026-W01", size: 25, activeInWeek: [25, 8] },
  ],
};
