import React, { useEffect, useId, useState } from 'react';
import { Input } from 'antd';
import './index.less';

interface GraphCaptchaProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  imageBase64: string;
  loading?: boolean;
  onRefresh: () => void;
  onImageError?: () => void;
}

const GraphCaptcha: React.FC<GraphCaptchaProps> = ({
  label = '图形验证码:',
  value,
  onChange,
  imageBase64,
  loading = false,
  onRefresh,
  onImageError,
}) => {
  const inputId = useId();
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  useEffect(() => {
    setImageLoadFailed(false);
  }, [imageBase64]);
  const unavailable = loading || !imageBase64 || imageLoadFailed;
  return (
    <div className="graph-captcha-field">
      <label className="captcha-label" htmlFor={inputId}>
        {label}
      </label>
      <Input
        id={inputId}
        className="captcha-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="请输入图形验证码"
        autoComplete="off"
        disabled={unavailable}
      />
      <button
        type="button"
        className="captcha-image"
        onClick={() => onRefresh()}
        title="看不清？点击刷新"
        aria-label="刷新图形验证码"
      >
        {imageBase64 && !imageLoadFailed ? (
          <img
            src={imageBase64}
            alt="图形验证码"
            onError={() => {
              setImageLoadFailed(true);
              onImageError?.();
            }}
          />
        ) : (
          <span>
            {loading
              ? '加载中...'
              : imageLoadFailed
              ? '图片加载失败，点击刷新'
              : '点击刷新'}
          </span>
        )}
      </button>
    </div>
  );
};

export default GraphCaptcha;
