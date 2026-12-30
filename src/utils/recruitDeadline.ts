import { get, putWithMsg } from '../fetch';
import {
  isRecruitDeadlinePast,
  parseRecruitDeadline,
  RecruitDeadlineSetting,
} from './recruitDeadlineValue';

export async function getRecruitDeadline(
  cycle?: string,
): Promise<RecruitDeadlineSetting> {
  const query = cycle ? `?cycle=${encodeURIComponent(cycle)}` : '';
  const response = (await get(`/recruit/deadline${query}`, false, true, 'no-store')) as {
    data?: unknown;
  };
  const setting = parseRecruitDeadline(response.data);
  if (cycle && setting.cycle !== cycle) throw new Error('报名截止时间届次不匹配');
  return setting;
}

export async function setRecruitDeadline(
  setting: RecruitDeadlineSetting,
): Promise<RecruitDeadlineSetting> {
  const response = await putWithMsg('/recruit/deadline', setting);
  const saved = parseRecruitDeadline(response.data);
  if (saved.cycle !== setting.cycle) throw new Error('报名截止时间届次不匹配');
  return saved;
}

// Public read: deduplicate simultaneous requests, not completed settings.
export type RecruitSetting = Pick<RecruitDeadlineSetting, 'cycle' | 'deadline'>;
let deadlineRequest: Promise<RecruitSetting> | undefined;

export function getRecruitSetting(): Promise<RecruitSetting> {
  deadlineRequest ??= getRecruitDeadline()
    .then(({ cycle, deadline }) => ({ cycle, deadline }))
    .catch(() => ({ cycle: '', deadline: '' }))
    .finally(() => {
      deadlineRequest = undefined;
    });
  return deadlineRequest;
}

// 报名页只提供当前届次的提示；最终校验由后端完成，避免管理员延期后旧页面错误拦截。
export async function hasRecruitDeadlinePassed(): Promise<boolean> {
  const { deadline } = await getRecruitSetting();
  return isRecruitDeadlinePast(deadline);
}
