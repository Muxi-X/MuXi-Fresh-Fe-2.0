import React, { useEffect, useState } from 'react';
import { Input, Modal, message } from 'antd';
import './SignIn.less';
import { post, postPwd } from '../../fetch';
import GraphCaptcha from '../../components/GraphCaptcha';
import {
  getRequestErrorMessage,
  isPasswordTooLong,
  PASSWORD_TOO_LONG_MESSAGE,
  useSendVerificationCode,
} from '../../utils/captcha';
import { useNavigate } from 'react-router-dom';
import { SignInResult } from './SignIn.ts';
import { ChangeUserInfoResult } from '../HomePage/UserInfo.ts';
import { GetAuthSetPasswordResult } from '../PersonalPage/PersonalPage.ts';

const SignIn: React.FC = () => {
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [verifyCode, setVerifyCode] = useState('');

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const [isSend, setIsSend] = useState(false);
  const [countdown, setCountdown] = useState(60);

  const {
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
  } = useSendVerificationCode();

  const navigate = useNavigate();

  useEffect(() => {
    if (isSend) {
      const timer = setTimeout(() => {
        if (countdown > 0) {
          setCountdown((countdown) => countdown - 1);
        } else {
          setIsSend(false);
          setCountdown(60);
          clearTimeout(timer);
        }
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown, isSend]);

  const sendVerificationCode = async (email: string, type: string) => {
    const testEmail =
      /^[\w!#$%&'*+/=?^_`{|}~-]+(?:\.[\w!#$%&'*+/=?^_`{|}~-]+)*@(?:[\w](?:[\w-]*[\w])?\.)+[\w](?:[\w-]*[\w])?$/;
    const isEmail = testEmail.test(email);

    if (!isEmail) {
      console.log(isEmail);
      void message.error('邮箱填写有误，请重试！');
      return;
    }

    try {
      const sent = await sendCode(email, type);
      if (sent) {
        void message.success('验证码已发送！');
        setIsSend(true);
      }
    } catch (e) {
      console.error(e);
      void message.error(getRequestErrorMessage(e));
    }
  };

  const showPasswordModal = () => {
    refreshCaptcha();
    setIsPasswordModalOpen(true);
  };

  const changePassword = () => {
    const testEmail =
      /^[\w!#$%&'*+/=?^_`{|}~-]+(?:\.[\w!#$%&'*+/=?^_`{|}~-]+)*@(?:[\w](?:[\w-]*[\w])?\.)+[\w](?:[\w-]*[\w])?$/;
    const isEmail = testEmail.test(email);

    if (!isEmail) {
      void message.error('邮箱填写有误，请重试！');
      return;
    }

    if (verifyCode === '') {
      void message.error('请填写验证码！');
      return;
    }

    if (isPasswordTooLong(newPassword)) {
      void message.error(PASSWORD_TOO_LONG_MESSAGE);
      return;
    }

    const req = {
      email: email,
      verify_code: verifyCode,
    };

    void post('/auth/auth-set-password', req, true).then(
      (r: GetAuthSetPasswordResult) => {
        if (r.code === 200) {
          const { auth_set_password_token } = r.data;
          const data = {
            password: newPassword,
          };
          void postPwd('/auth/set-password', data, auth_set_password_token).then(
            (r: ChangeUserInfoResult) => {
              if (r.code === 200) {
                void message.success('修改密码成功！');
                cancelPasswordModal();
              } else {
                void message.error('修改密码失败，请重试！');
                cancelPasswordModal();
              }
            },
            (e) => {
              console.error(e);
              void message.error('修改密码失败，请重试！');
              cancelPasswordModal();
            },
          );
        } else {
          void message.error('验证码错误，请重试！');
          cancelPasswordModal();
        }
      },
      (e) => {
        console.error(e);
        void message.error('修改密码失败，请重试！');
        cancelPasswordModal();
      },
    );
  };

  const cancelPasswordModal = () => {
    setIsPasswordModalOpen(false);
    setVerifyCode('');
    setEmail('');
    setNewPassword('');
    resetCaptcha();
    setIsSend(false);
    setCountdown(60);
  };

  const signIn = () => {
    const testEmail =
      /^[\w!#$%&'*+/=?^_`{|}~-]+(?:\.[\w!#$%&'*+/=?^_`{|}~-]+)*@(?:[\w](?:[\w-]*[\w])?\.)+[\w](?:[\w-]*[\w])?$/;
    const isEmail = testEmail.test(account);

    if (isEmail) {
      // 是email就邮箱登录
      const signInReq = {
        user_name: account,
        password: password,
      };
      post('/auth/login', signInReq, false).then(
        (r: SignInResult) => {
          if (r.code === 200) {
            localStorage.setItem('token', r.data.token);
            void message.success('登录成功！');
            navigate('/app');
          } else {
            void message.error(`${r.msg}，请重试`);
            // getCodeImg();
          }
        },
        (e) => {
          console.error(e);
          void message.error('登录失败，请重试！');
          // getCodeImg();
        },
      );
    } else {
      // 不是email就学号登录
      // const signInReq = {
      //   student_id: account,
      //   password: password,
      // };
      // post('/auth/ccnuLogin', signInReq, false).then(
      //   (r: SignInResult) => {
      //     if (r.code === 200) {
      //       localStorage.setItem('token', r.data.token);
      //       void message.success('登录成功！');
      //       navigate('/app');
      //     } else {
      //       void message.error(`${r.msg}，请重试！`);
      //       // getCodeImg();
      //     }
      //   },
      //   (e) => {
      //     console.error(e);
      //     void message.error('登录失败，请重试！');
      //     // getCodeImg();
      //   },
      // );
      void message.error('请使用邮箱登录');
    }
  };

  return (
    <>
      <div className="signIn-box">
        <div className="signIn-wrap">
          <div className="signIn-img-box">
            <img
              className="signIn-background"
              src={'https://muxi-fresh.muxixyz.com/fe-static/signInImg.png'}
              alt=""
            />
            <div className="logo-box1">
              <img
                src={'https://ossfresh-test.muxixyz.com/%E7%BB%84%208%402x.png'}
                alt=""
              />
            </div>
            <div className="logo-box2">
              <img
                src={'https://ossfresh-test.muxixyz.com/%E7%BB%84%209%402x.png'}
                alt=""
              />
            </div>
            <div className="logo-box3">
              <img
                src={'https://ossfresh-test.muxixyz.com/%E7%BB%84%2011%402x.png'}
                alt=""
              />
            </div>
            <div className="logo-box4">
              <img
                src={'https://ossfresh-test.muxixyz.com/%E7%BB%84%2012%402x.png'}
                alt=""
              />
            </div>
            <div className="logo-text">
              <img
                src={'https://ossfresh-test.muxixyz.com/MUXI%20STUDIO%404x.png'}
                alt=""
              />
            </div>
          </div>
          <div className="signIn-form">
            <div className="email-box">
              <div className="box-label">账号:</div>
              <Input
                className="input-field"
                onChange={(e) => {
                  setAccount(e.target.value);
                }}
                value={account}
              />
            </div>
            <div className="password-box">
              <div className="box-label">密码:</div>
              <Input.Password
                className="input-field"
                onChange={(e) => {
                  setPassword(e.target.value);
                }}
                value={password}
              />
            </div>
            {/* <div className="verification-code-box">
              <div className="box-label">验证码:</div>
              <Input
                className="input-field"
                onChange={(e) => {
                  setVerifyCode(e.target.value);
                }}
                value={verifyCode}
              />
              <div className="code-img-box" onClick={getCodeImg}>
                <img className="code-img" src={codeImg} alt="" />
              </div>
            </div> */}
            <div className="forget-password-box">
              <span className="box-content" onClick={showPasswordModal}>
                忘记密码？
              </span>
            </div>
            <div className="btn-box">
              <div className="signIn-btn" onClick={signIn}>
                登录
              </div>
              <div
                className="signUp-btn"
                onClick={() => {
                  navigate('/register');
                }}
              >
                注册
              </div>
            </div>
          </div>
        </div>
      </div>
      <Modal
        className="forget-password-modal"
        open={isPasswordModalOpen}
        onOk={changePassword}
        onCancel={cancelPasswordModal}
        okText="确认"
        cancelText="取消"
        centered
      >
        <div className="email-box">
          <div className="box-label">邮箱:</div>
          <Input
            className="input-field"
            disabled={sending}
            onChange={(e) => {
              setEmail(e.target.value);
              setVerifyCode('');
              if (isSend) {
                setIsSend(false);
                setCountdown(60);
              }
            }}
            value={email}
            placeholder="请输入邮箱"
          />
        </div>
        <div className="password-box">
          <div className="box-label">新密码:</div>
          <Input.Password
            className="input-field"
            onChange={(e) => setNewPassword(e.target.value)}
            value={newPassword}
            placeholder="请输入新密码"
          />
        </div>
        <GraphCaptcha
          value={captchaCode}
          onChange={setCaptchaCode}
          imageBase64={imageBase64}
          loading={captchaLoading}
          onRefresh={refreshCaptcha}
          onImageError={markCaptchaImageFailed}
        />
        <div className="verifyCode-box">
          <div className="box-label">验证码:</div>
          <Input
            className="input-field"
            value={verifyCode}
            onChange={(e) => setVerifyCode(e.target.value)}
            required
          />
          {!isSend ? (
            <button
              type="button"
              className={`get-verifyCode-btn${!canSend ? ' send-code-disabled' : ''}`}
              disabled={!canSend}
              onClick={() => void sendVerificationCode(email, 'set_password')}
            >
              获取验证码
            </button>
          ) : (
            <div className="countdown-box">{`${countdown}s`}</div>
          )}
        </div>
      </Modal>
    </>
  );
};

export default SignIn;
