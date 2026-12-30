import { message } from 'antd';

const preUrl = '/api/v2';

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
type BusinessResponse = {
  code: number;
  msg?: string;
  [key: string]: unknown;
};

export function postWithMsg(
  url = '',
  data = {},
  isToken = true,
): Promise<BusinessResponse> {
  return requestWithMsg('POST', url, data, isToken);
}

export function putWithMsg(
  url = '',
  data = {},
  isToken = true,
): Promise<BusinessResponse> {
  return requestWithMsg('PUT', url, data, isToken);
}

async function requestWithMsg(
  method: 'POST' | 'PUT',
  url: string,
  data: object,
  isToken: boolean,
): Promise<BusinessResponse> {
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
    method,
    headers,
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('401');
    } else if (response.status === 400) {
      const errorData = (await response.json()) as { code: number; msg?: string };
      throw new Error(errorData.msg || `${errorData.code}`);
    }
    throw new Error(`${response.status}`);
  }

  const res = (await response.json()) as BusinessResponse;
  if (res.code !== 200) {
    throw new Error(res.msg || `${res.code}`);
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
  cache?: RequestCache,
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

  const response = await fetch(`${preUrl}${url}`, {
    method: 'GET',
    headers,
    redirect: 'follow',
    cache,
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
