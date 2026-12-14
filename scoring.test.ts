import { expect, test } from "bun:test";
import { scoreSeason } from "./scoring";

const alice = { competitorId: "A", name: "Alice" };
const bob = { competitorId: "B", name: "Bob" };

test("uses the best average across rounds and Multi-Blind points", () => {
  const rows = scoreSeason([{
    id: "I",
    rounds: [
      { eventId: "555", formatId: "a", results: [
        { ...alice, best: 380, average: 500 },
        { ...bob, best: 500, average: 1000 },
      ] },
      { eventId: "555", formatId: "a", results: [
        { ...alice, best: 150, average: -1 },
        { ...bob, best: 350, average: 800 },
      ] },
      { eventId: "333mbf", formatId: "2", results: [
        { ...alice, best: 790010000, average: 0 },
        { ...bob, best: 890020000, average: 0 },
      ] },
    ],
  }]);

  expect(rows.map(({ total }) => total)).toEqual([100, 56.25]);
});

test("weights published stages equally and gives missed events zero", () => {
  const rows = scoreSeason([
    { id: "I", rounds: [
      { eventId: "333bf", formatId: "5", results: [{ ...alice, best: 1000, average: 0 }] },
      { eventId: "555", formatId: "a", results: [{ ...bob, best: 2000, average: 2200 }] },
    ] },
    { id: "II", rounds: [
      { eventId: "555", formatId: "a", results: [{ ...bob, best: 1800, average: 2000 }] },
    ] },
    { id: "III", rounds: [{ eventId: "555", formatId: "a", results: [] }] },
  ]);

  expect(rows.map(({ rank, name, stages, total }) => ({ rank, name, stages, total }))).toEqual([
    { rank: 1, name: "Bob", stages: [50, 100, null], total: 75 },
    { rank: 2, name: "Alice", stages: [50, 0, null], total: 25 },
  ]);
});

test("gives equal scores the same rank", () => {
  const rows = scoreSeason([{ id: "I", rounds: [
    { eventId: "333bf", formatId: "5", results: [
      { ...alice, best: 1000, average: 0 },
      { ...bob, best: 1000, average: 0 },
    ] },
  ] }]);

  expect(rows.map(({ rank }) => rank)).toEqual([1, 1]);
});
