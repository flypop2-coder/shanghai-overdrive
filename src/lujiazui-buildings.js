import survey from './lujiazui-survey.json' with { type: 'json' };

// The finish survey stores sRGB colours and metre-scale repeats. Each child
// part can override the main building's profile independently of its height.
const profiles = Object.fromEntries(
  Object.entries(survey.profiles).map(([id, profile]) => [
    id,
    { ...survey.families[profile.family], ...profile },
  ]),
);

export function pudongFacade(b) {
  return profiles[survey.ids[b.id] ?? survey.ids[b.parent]] ?? null;
}
