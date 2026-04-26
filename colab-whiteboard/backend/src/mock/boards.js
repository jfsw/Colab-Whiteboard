const createEmptyContent = () => ({
  documentState: {
    entitiesById: {},
    order: [],
  },
});

export const boards = [
  {
    id: "board-1",
    name: "Product Planning",
    owner: "alex",
    updatedAt: "2026-04-07T17:00:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-2",
    name: "Design Sprint",
    owner: "sam",
    updatedAt: "2026-04-08T09:15:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-3",
    name: "Weekly Retro",
    owner: "jamie",
    updatedAt: "2026-04-08T10:30:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-4",
    name: "Q3 Roadmap Review",
    owner: "morgan",
    updatedAt: "2026-04-09T14:20:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-5",
    name: "User Journey Mapping",
    owner: "casey",
    updatedAt: "2026-04-10T08:45:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-6",
    name: "API Integration Notes",
    owner: "riley",
    updatedAt: "2026-04-11T16:05:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-7",
    name: "Onboarding Workshop",
    owner: "taylor",
    updatedAt: "2026-04-12T11:10:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-8",
    name: "Incident Timeline",
    owner: "jordan",
    updatedAt: "2026-04-13T19:35:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-9",
    name: "Research Synthesis",
    owner: "drew",
    updatedAt: "2026-04-14T13:55:00.000Z",
    content: createEmptyContent(),
  },
  {
    id: "board-10",
    name: "Marketing Campaign Draft",
    owner: "blake",
    updatedAt: "2026-04-15T07:25:00.000Z",
    content: createEmptyContent(),
  },
];
