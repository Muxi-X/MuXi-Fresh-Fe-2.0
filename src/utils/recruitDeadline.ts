import { get } from '../fetch';

export type RecruitSetting = { cycle: string; deadline: string };

let deadlineRequest: Promise<RecruitSetting> | undefined;

// Share concurrent requests, but never cache a completed result for the
// entire SPA lifetime: administrators may change the deadline or cycle.
export function getRecruitSetting(): Promise<RecruitSetting> {
  deadlineRequest ??= get('/recruit/deadline', false)
    .then((res) => ({
      cycle: typeof res.data?.cycle === 'string' ? res.data.cycle : '',
      deadline: typeof res.data?.deadline === 'string' ? res.data.deadline : '',
    }))
    .catch(() => ({ cycle: '', deadline: '' }))
    .finally(() => {
      deadlineRequest = undefined;
    });
  return deadlineRequest;
}

export async function hasRecruitDeadlinePassed(): Promise<boolean> {
  const { deadline } = await getRecruitSetting();
  if (!deadline) return false;
  const deadlineDate = new Date(`${deadline.replace(' ', 'T')}+08:00`);
  return !Number.isNaN(deadlineDate.getTime()) && Date.now() > deadlineDate.getTime();
}
