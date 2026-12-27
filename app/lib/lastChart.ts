// Which chart was open last, so the deck can land on it. In memory only: a reload starts at the top.
let lastChart: string | null = null;

export function setLastChart(id: string) {
  lastChart = id;
}

export function takeLastChart(): string | null {
  const id = lastChart;
  lastChart = null;
  return id;
}
