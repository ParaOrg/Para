// The few GitHub REST calls the watch makes, with the workflow's own GITHUB_TOKEN. It reads
// workflow runs and the published map on main, and reads and writes issues, nothing else.

import { ALERT_LABEL } from './alerts.mjs';

const PAGE_SIZE = 100;

// The labels the watch's scripts make, as GitHub shows them.
const LABELS = {
  [ALERT_LABEL]: {
    color: 'd73a4a',
    description: 'Something live is broken; opened and closed by the watch',
  },
  'error-alarm': {
    color: 'e99695',
    description: 'An error on many phones; opened and closed by error-reports.yml',
  },
  'error-digest': {
    color: 'c5def5',
    description: "The week's commonest errors; opened and closed by error-reports.yml",
  },
  'usage-digest': {
    color: 'c5def5',
    description: "The week's usage counts; opened and closed by usage-digest.yml",
  },
};

const API = 'https://api.github.com';
// A file's own bytes from the contents API, not a description of it.
const RAW = 'application/vnd.github.raw+json';

/**
 * A client for one repository (`owner/name`) and one label's issues. `beforeWrite` is waited for
 * before each write.
 */
export function gitHub({ repository, token, label = ALERT_LABEL, beforeWrite }) {
  async function call(method, path, body, accept = 'application/vnd.github+json') {
    if (method !== 'GET') await beforeWrite?.();
    const response = await fetch(`${API}/repos/${repository}${path}`, {
      method,
      headers: {
        Accept: accept,
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 404 && method === 'GET') return null;
    if (!response.ok) {
      throw new Error(
        `GitHub ${method} ${path} answered ${response.status}: ${await response.text()}`,
      );
    }
    return response.status === 204 ? null : response.json();
  }

  return {
    /** Whether only the people let into the repository can see it. False when GitHub doesn't say. */
    async isPrivate() {
      const answer = await call('GET', '');
      // An `internal` one is private too, in GitHub's answer, but a whole company can open it.
      return answer?.private === true && answer.visibility === 'private';
    },

    /** Recent runs of one workflow file, newest first, with `status` e.g. `success`. */
    async workflowRuns(file, status) {
      const answer = await call(
        'GET',
        `/actions/workflows/${file}/runs?status=${status}&per_page=30`,
      );
      return answer?.workflow_runs ?? [];
    },

    /**
     * The published map as main has it: its index's `published_at`, and when main last took a
     * commit to that file. The file is asked for raw, so the answer is the index itself.
     */
    async publishedMapOnMain() {
      const path = 'public/data/index.v6.json';
      const index = await call('GET', `/contents/${path}?ref=main`, undefined, RAW);
      const commits = await call('GET', `/commits?sha=main&path=${path}&per_page=1`);
      const committedAt = commits?.[0]?.commit?.committer?.date;
      if (typeof index?.published_at !== 'string' || typeof committedAt !== 'string') {
        throw new Error(`main's ${path} or its last commit could not be read`);
      }
      return { publishedAt: index.published_at, committedAt };
    },

    /**
     * The label's issues, open and closed, most recently updated first: the newest 100, or
     * with `everyPage` all of them.
     */
    async alertIssues({ everyPage = false } = {}) {
      const items = [];
      for (let page = 1; ; page += 1) {
        const answer = await call(
          'GET',
          `/issues?labels=${label}&state=all&sort=updated&direction=desc&per_page=${PAGE_SIZE}&page=${page}`,
        );
        items.push(...(answer ?? []));
        if (!everyPage || (answer ?? []).length < PAGE_SIZE) break;
      }
      return items
        .filter((item) => !item.pull_request)
        .map((item) => ({
          number: item.number,
          state: item.state,
          body: item.body ?? '',
          closedAt: item.closed_at,
          labels: item.labels.map(({ name }) => name),
        }));
    },

    /** Does what `planAlerts` decided. */
    async apply(action) {
      let { number } = action;
      if (action.type === 'create') {
        await ensureLabel();
        const issue = await call('POST', '/issues', {
          title: action.title,
          body: action.body,
          labels: [label, ...(action.labels ?? [])],
        });
        number = issue.number;
      }
      if (action.type === 'reopen') {
        await call('PATCH', `/issues/${action.number}`, { state: 'open', body: action.body });
      }
      if (action.type === 'update') {
        await call('PATCH', `/issues/${action.number}`, { body: action.body });
      }
      if (action.comment) {
        await call('POST', `/issues/${number}/comments`, { body: action.comment });
      }
      if (action.type === 'close') {
        await call('PATCH', `/issues/${action.number}`, {
          state: 'closed',
          state_reason: 'completed',
        });
      }
      return number;
    },
  };

  async function ensureLabel() {
    if (await call('GET', `/labels/${label}`)) return;
    await call('POST', '/labels', { name: label, ...LABELS[label] });
  }
}
