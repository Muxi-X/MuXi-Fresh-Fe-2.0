import { useCallback, useEffect, useRef, useState } from 'react';
import { message } from 'antd';
import { BackendMessageError, RequestTimeoutError, get, postWithMsg } from '../fetch';

export const PASSWORD_MAX_BYTES = 72;
export const PASSWORD_TOO_LONG_MESSAGE = '密码长度不能超过72字节';

export const isPasswordTooLong = (password: string): boolean =>
  new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES;

export class SendCodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SendCodeError';
  }
}

interface CaptchaResult {
  data?: {
    image_base64?: string;
    image_id?: string;
  };
}

export function useSendVerificationCode() {
  const [imageId, setImageId] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [captchaCode, setCaptchaCode] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const captchaRequestSeq = useRef(0);
  const captchaAbort = useRef<AbortController | null>(null);
  const lastRefreshAt = useRef(0);
  const sendSession = useRef(0);
  const sendingSession = useRef<number | null>(null);

  useEffect(
    () => () => {
      captchaRequestSeq.current += 1;
      captchaAbort.current?.abort();
      captchaAbort.current = null;
      lastRefreshAt.current = 0;
      sendSession.current += 1;
    },
    [],
  );

  const refreshCaptcha = useCallback((force = false) => {
    const now = Date.now();
    // 手动刷新节流，防止加载中/失败后连续点击产生大量无意义请求；
    // 发码结束后的自动刷新需要强制刷新，避免被 1 秒节流误拦。
    if (!force && now - lastRefreshAt.current < 1000) return;
    lastRefreshAt.current = now;
    const seq = ++captchaRequestSeq.current;
    captchaAbort.current?.abort();
    const controller = new AbortController();
    captchaAbort.current = controller;
    setImageLoadFailed(false);
    setImageId('');
    setImageBase64('');
    setCaptchaCode('');
    setCaptchaLoading(true);
    void (async () => {
      try {
        const r = (await get(
          '/auth/get-captcha',
          false,
          true,
          10000,
          controller.signal,
        )) as CaptchaResult;
        if (seq !== captchaRequestSeq.current) return;
        const nextImageId = r?.data?.image_id;
        const nextImageBase64 = r?.data?.image_base64;
        if (
          typeof nextImageId !== 'string' ||
          nextImageId.trim() === '' ||
          typeof nextImageBase64 !== 'string' ||
          nextImageBase64.trim() === ''
        ) {
          throw new Error('invalid captcha response');
        }
        setImageId(nextImageId);
        setImageBase64(nextImageBase64);
        setCaptchaLoading(false);
      } catch (e) {
        if (seq !== captchaRequestSeq.current) return;
        console.error(e);
        setImageId('');
        setImageBase64('');
        setCaptchaLoading(false);
        void message.error('获取图形验证码失败，请点击图片重试');
      }
    })();
  }, []);

  const resetCaptcha = useCallback(() => {
    captchaRequestSeq.current += 1;
    captchaAbort.current?.abort();
    captchaAbort.current = null;
    lastRefreshAt.current = 0;
    sendSession.current += 1;
    sendingSession.current = null;
    setImageLoadFailed(false);
    setImageId('');
    setImageBase64('');
    setCaptchaCode('');
    setCaptchaLoading(false);
    setSending(false);
  }, []);

  const markCaptchaImageFailed = useCallback(() => {
    setImageLoadFailed(true);
  }, []);

  const captchaReady =
    !captchaLoading && !imageLoadFailed && Boolean(imageId) && Boolean(imageBase64);

  const sendCode = useCallback(
    async (email: string, type: string): Promise<boolean> => {
      if (captchaLoading) {
        throw new SendCodeError('图形验证码加载中，请稍候');
      }
      if (!captchaReady) {
        throw new SendCodeError('图形验证码已失效，请点击图片刷新');
      }
      const trimmedCode = captchaCode.trim();
      if (!trimmedCode) {
        throw new SendCodeError('请输入图形验证码');
      }
      const session = sendSession.current;
      if (sendingSession.current === session) {
        throw new SendCodeError('验证码发送中，请稍候');
      }

      const captchaSeqAtSend = captchaRequestSeq.current;
      sendingSession.current = session;
      setSending(true);
      try {
        const res = (await postWithMsg(
          '/auth/send-verification-code',
          {
            email,
            type,
            image_id: imageId,
            verify_code: trimmedCode,
          },
          false,
          15000,
        )) as { data?: { flag?: boolean } };
        if (res.data?.flag !== true) {
          throw new SendCodeError('验证码发送失败，请重试');
        }
        if (sendSession.current !== session) {
          return false;
        }
        if (captchaRequestSeq.current === captchaSeqAtSend) {
          refreshCaptcha(true);
        }
        return true;
      } catch (e) {
        if (sendSession.current !== session) {
          return false;
        }
        if (captchaRequestSeq.current === captchaSeqAtSend) {
          refreshCaptcha(true);
        }
        throw e;
      } finally {
        if (sendSession.current === session) {
          sendingSession.current = null;
          setSending(false);
        }
      }
    },
    [captchaCode, captchaLoading, captchaReady, imageId, refreshCaptcha],
  );

  const canSend = captchaReady && captchaCode.trim() !== '' && !sending;

  return {
    imageId,
    imageBase64,
    captchaCode,
    setCaptchaCode,
    captchaLoading,
    sending,
    canSend,
    markCaptchaImageFailed,
    refreshCaptcha,
    resetCaptcha,
    sendCode,
  };
}

export function getRequestErrorMessage(
  error: unknown,
  fallback = '获取验证码失败，请重试',
): string {
  if (error instanceof BackendMessageError) {
    if (error.hasUserMessage) {
      return error.message;
    }
    if (error.status === 429) {
      return '验证码请求过于频繁，请稍后重试';
    }
    return fallback;
  }
  if (error instanceof SendCodeError || error instanceof RequestTimeoutError) {
    return error.message;
  }
  if (error instanceof Error && error.message === '429') {
    return '验证码请求过于频繁，请稍后重试';
  }
  return fallback;
}
