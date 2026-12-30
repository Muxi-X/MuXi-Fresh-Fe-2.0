// 后端的 deadline 是北京时间墙钟值，而非浏览器所在时区的时间。
export interface RecruitDeadlineSetting {
  cycle: string;
  deadline: string;
  rev: number;
}

export function normalizeDeadlineInput(value: string): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(:\d{2})?$/.exec(value);
  if (!match || match[1].startsWith('0000')) return null;

  const normalized = `${match[1]}T${match[2]}${match[3] ?? ':00'}`;
  const date = new Date(`${normalized}Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 19) !== normalized) {
    return null;
  }
  return normalized.replace('T', ' ');
}

export function isRecruitDeadlinePast(deadline: string, now = Date.now()): boolean {
  if (!deadline) return false;
  const normalized = normalizeDeadlineInput(deadline.replace(' ', 'T'));
  return normalized !== null && now > Date.parse(`${normalized.replace(' ', 'T')}+08:00`);
}

export function parseRecruitDeadline(data: unknown): RecruitDeadlineSetting {
  if (typeof data !== 'object' || data === null) {
    throw new Error('报名截止时间响应格式异常');
  }

  const { cycle, deadline, rev } = data as Partial<RecruitDeadlineSetting>;
  if (
    typeof cycle !== 'string' ||
    !/^\d{4}(spring|autumn)$/.test(cycle) ||
    cycle.startsWith('0000') ||
    typeof deadline !== 'string' ||
    (deadline !== '' &&
      normalizeDeadlineInput(deadline.replace(' ', 'T')) !== deadline) ||
    typeof rev !== 'number' ||
    !Number.isSafeInteger(rev) ||
    rev < 0
  ) {
    throw new Error('报名截止时间响应格式异常');
  }
  return { cycle, deadline, rev };
}

export function recruitCycleLabel(cycle: string): string {
  return `${cycle.slice(0, 4)} 年${cycle.endsWith('spring') ? '春招' : '秋招'}`;
}
