import { message } from 'antd';

const preUrl = '/api/v2';

export class BackendMessageError extends Error {
  status?: number;
  code?: number;
  hasUserMessage: boolean;

  constructor(
    message: string,
    options: { status?: number; code?: number; hasUserMessage?: boolean } = {},
  ) {
    super(message);
    this.name = 'BackendMessageError';
    this.status = options.status;
    this.code = options.code;
    this.hasUserMessage = options.hasUserMessage ?? true;
  }
}

export class RequestTimeoutError extends Error {
  constructor() {
    super('请求超时，请稍后重试');
    this.name = 'RequestTimeoutError';
  }
}

interface RequestResult {
  response: Response;
  text?: string;
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<RequestResult> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const text = await response.text();
    return { response, text };
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new RequestTimeoutError();
    }
    throw e;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function requestWithOptionalTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<RequestResult> {
  if (timeoutMs > 0) {
    return fetchWithTimeout(input, init, timeoutMs, externalSignal);
  }
  return { response: await fetch(input, init) };
}

async function readJson<T>(result: RequestResult): Promise<T> {
  if (result.text !== undefined) {
    return JSON.parse(result.text) as T;
  }
  return (await result.response.json()) as T;
}

type DeleteResponse = {
  code?: number;
  msg?: string;
  [key: string]: unknown;
};

export async function post(url = '', data = {}, isToken = true): Promise<any> {
  const headers = new Headers({
    'Content-Type': 'application/json;charset=utf-8',
  });

  if (isToken) {
    const token = localStorage.getItem('token');
    if (token) headers.append('Authorization', token);
    else {
      void message.error('未登录！');
    }
  }

  const response = await fetch(`${preUrl}${url}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('401');
    } else if (response.status === 400) {
      const errorData = (await response.json()) as { code: number; msg: string };
      throw new Error(`${errorData.code}`);
    }
  }

  const res = (await response.json()) as { code?: number; [key: string]: unknown };
  if (res.code !== 200) {
    throw new Error(`${res.code}`);
  }
  return res;
}

/**
 * 与 post 行为一致，仅业务失败（code !== 200）时抛出后端 msg（缺省回退为 code）。
 * 供需要区分具体业务错误文案的场景使用（如面评保存的版本冲突提示）。
 */
export async function postWithMsg(
  url = '',
  data = {},
  isToken = true,
  timeoutMs = 0,
): Promise<any> {
  const headers = new Headers({
    'Content-Type': 'application/json;charset=utf-8',
  });

  if (isToken) {
    const token = localStorage.getItem('token');
    if (token) headers.append('Authorization', token);
    else {
      void message.error('未登录！');
    }
  }

  const requestInit: RequestInit = {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  };
  const result = await requestWithOptionalTimeout(
    `${preUrl}${url}`,
    requestInit,
    timeoutMs,
  );
  const { response } = result;

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('401');
    }
    let errorMessage = '';
    let errorCode: number | undefined;
    try {
      const errorData = await readJson<{ code?: number; msg?: string }>(result);
      if (typeof errorData.msg === 'string' && errorData.msg) {
        errorMessage = errorData.msg;
      }
      if (typeof errorData.code === 'number') {
        errorCode = errorData.code;
      }
    } catch {
      // 非 JSON 错误响应保留 HTTP 状态码，避免解析失败掩盖原始错误。
    }
    if (errorMessage) {
      throw new BackendMessageError(errorMessage, {
        status: response.status,
        code: errorCode,
      });
    }
    if (errorCode !== undefined) {
      throw new BackendMessageError(`${errorCode}`, {
        status: response.status,
        code: errorCode,
        hasUserMessage: false,
      });
    }
    throw new BackendMessageError(`${response.status}`, {
      status: response.status,
      hasUserMessage: false,
    });
  }

  const res = await readJson<{
    code?: number;
    msg?: string;
    [key: string]: unknown;
  }>(result);
  if (res.code !== 200) {
    if (res.msg) {
      throw new BackendMessageError(res.msg, {
        status: response.status,
        code: res.code,
      });
    }
    throw new Error(`${res.code}`);
  }
  return res;
}

export async function postBlob(url = '', data = {}, isToken = true) {
  const headers = new Headers({
    'Content-Type': 'application/json;charset=utf-8',
  });

  if (isToken) {
    const token = localStorage.getItem('token');
    if (token) headers.append('Authorization', token);
    else {
      void message.error('未登录！');
    }
  }

  const response = await fetch(`${preUrl}${url}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text);
  }

  return await response.blob();
}

/**
 * @param checkCode 是否校验业务 code。默认 true。
 *   个别接口（如 `/task/assigned/list/selected`）后端未包 `{ code, msg, data }`，
 *   直接返回业务数据，此时需传 false 跳过校验，否则 code 恒为 undefined 会误判为失败。
 */
export async function get(
  url = '',
  isToken = true,
  checkCode = true,
  timeoutMs = 0,
  signal?: AbortSignal,
): Promise<any> {
  const headers = new Headers({
    'Content-Type': 'application/json;charset=utf-8',
  });

  if (isToken) {
    const token = localStorage.getItem('token');
    if (token) headers.append('Authorization', token);
    else {
      void message.error('未登录！');
    }
  }

  const requestInit: RequestInit = {
    method: 'GET',
    headers,
    redirect: 'follow',
  };
  const result = await requestWithOptionalTimeout(
    `${preUrl}${url}`,
    requestInit,
    timeoutMs,
    signal,
  );
  const { response } = result;

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('401');
    } else if (response.status === 400) {
      const errorData = await readJson<{ code: number; msg: string }>(result);
      throw new Error(`${errorData.code}`);
    }
  }

  const res = await readJson<{ code?: number; [key: string]: unknown }>(result);
  if (checkCode && res.code !== 200) {
    throw new Error(`${res.code}`);
  }
  return res;
}

export async function del(url = '', isToken = true): Promise<DeleteResponse> {
  const headers = new Headers({
    'Content-Type': 'application/json;charset=utf-8',
  });

  if (isToken) {
    const token = localStorage.getItem('token');
    if (token) headers.append('Authorization', token);
    else {
      void message.error('未登录！');
      throw new Error('未登录！');
    }
  }

  const response = await fetch(`${preUrl}${url}`, {
    method: 'DELETE',
    headers,
  });

  if (!response.ok) {
    let errorMessage = `${response.status}`;
    try {
      const errorData = (await response.json()) as Partial<DeleteResponse>;
      if (typeof errorData.msg === 'string' && errorData.msg) {
        errorMessage = errorData.msg;
      }
    } catch {
      errorMessage = `${response.status}`;
    }
    throw new Error(errorMessage);
  }

  const res = (await response.json()) as DeleteResponse;
  if (res.code !== 200) {
    throw new Error(res.msg || `${res.code}`);
  }
  return res;
}

export async function put(url = '', data = {}, isToken = true): Promise<any> {
  const headers = new Headers({
    'Content-Type': 'application/json;charset=utf-8',
  });

  if (isToken) {
    const token = localStorage.getItem('token');
    if (token) headers.append('Authorization', token);
    else {
      void message.error('未登录！');
    }
  }

  const response = await fetch(`${preUrl}${url}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('401');
    } else if (response.status === 400) {
      const errorData = (await response.json()) as { code: number; msg: string };
      throw new Error(`${errorData.code}`);
    }
  }

  const res = (await response.json()) as { code?: number;[key: string]: unknown };
  if (res.code !== 200) {
    throw new Error(`${res.code}`);
  }
  return res;
}

export async function postPwd(url = '', data = {}, token: string) {
  const headers = new Headers({
    'Content-Type': 'application/json;charset=utf-8',
  });

  if (token) headers.append('Authorization', token);
  else {
    void message.error(' 未登录！');
  }

  const response = await fetch(`${preUrl}${url}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error(`${response.status}`);
  }

  return response.json();
}
