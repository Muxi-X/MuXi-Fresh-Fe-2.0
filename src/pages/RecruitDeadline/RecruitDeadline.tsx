import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Popconfirm,
  Select,
  Space,
  Spin,
  Typography,
  message,
} from 'antd';
import { useEffect, useState } from 'react';
import { get } from '../../fetch';
import { getRecruitDeadline, setRecruitDeadline } from '../../utils/recruitDeadline';
import {
  normalizeDeadlineInput,
  RecruitDeadlineSetting,
  recruitCycleLabel,
} from '../../utils/recruitDeadlineValue';

const conflictMessage = 'deadline has been modified, please refresh';

const RecruitDeadline = () => {
  const [permission, setPermission] = useState<
    'loading' | 'allowed' | 'denied' | 'error'
  >('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    get('/form/judge')
      .then((res: { data?: { user_type?: string } }) => {
        if (!alive) return;
        const role = res.data?.user_type;
        setPermission(role === 'admin' || role === 'super_admin' ? 'allowed' : 'denied');
      })
      .catch(() => {
        if (alive) setPermission('error');
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  return (
    <Card title="招新时间设置" style={{ width: 'min(680px, 80vw)', margin: '32px auto' }}>
      {permission === 'loading' && (
        <Spin tip="正在检查权限">
          <div style={{ height: 64 }} />
        </Spin>
      )}
      {permission === 'denied' && (
        <Alert type="warning" showIcon message="仅管理员和超级管理员可设置报名截止时间" />
      )}
      {permission === 'error' && (
        <Alert
          type="error"
          showIcon
          message="权限检查失败，请重新登录或重试"
          action={
            <Button
              onClick={() => {
                setPermission('loading');
                setAttempt((value) => value + 1);
              }}
            >
              重试
            </Button>
          }
        />
      )}
      {permission === 'allowed' && <DeadlineEditor />}
    </Card>
  );
};

const DeadlineEditor = () => {
  const [cycle, setCycle] = useState('');
  const [snapshot, setSnapshot] = useState<RecruitDeadlineSetting | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let alive = true;
    getRecruitDeadline(cycle || undefined)
      .then((setting) => {
        if (!alive) return;
        setSnapshot(setting);
        setInput(setting.deadline.replace(' ', 'T'));
      })
      .catch(() => {
        if (alive) setLoadError(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [cycle, refresh]);

  const reset = () => {
    setSnapshot(null);
    setInput('');
    setLoading(true);
    setLoadError(false);
    setNeedsRefresh(false);
  };

  const reload = () => {
    reset();
    setRefresh((value) => value + 1);
  };

  const activeCycle = cycle || snapshot?.cycle;
  // 默认届次以 GET 返回值为准；仍可提前配置下一年的春招/秋招。
  const year = new Date().getUTCFullYear();
  const options = Array.from({ length: 6 }, (_, i) => year + 1 - i).flatMap((y) =>
    ['autumn', 'spring'].map((season) => `${y}${season}`),
  );
  if (activeCycle && !options.includes(activeCycle)) options.unshift(activeCycle);
  const deadline = normalizeDeadlineInput(input);
  const canSave =
    snapshot !== null &&
    snapshot.cycle === activeCycle &&
    deadline !== null &&
    deadline !== snapshot.deadline &&
    !loading &&
    !saving &&
    !needsRefresh &&
    !loadError;

  const save = async () => {
    if (!canSave || !snapshot || deadline === null) return;
    setSaving(true);
    try {
      const saved = await setRecruitDeadline({
        cycle: snapshot.cycle,
        deadline,
        rev: snapshot.rev,
      });
      setSnapshot(saved);
      setInput(saved.deadline.replace(' ', 'T'));
      void message.success('报名截止时间已更新');
    } catch (error) {
      // 不能用旧 rev 自动重试。即使响应丢失，也要先读取服务端的最新状态。
      setNeedsRefresh(true);
      if (error instanceof Error && error.message === conflictMessage) {
        void message.warning('截止时间已被其他管理员修改，请刷新后重新确认');
      } else if (
        error instanceof Error &&
        (error.message === 'permission denied' || error.message === '401')
      ) {
        void message.error('没有设置权限或登录已过期，请重新登录');
      } else {
        void message.error('保存结果未确认，请刷新最新截止时间后重试');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Text type="secondary">
        按招新届次设置报名截止时间，统一使用北京时间（UTC+8）。保存后由服务端执行截止校验。可提前配置其他届次，但当前招新届次仍由后端决定。
      </Typography.Text>
      <Form layout="vertical">
        <Form.Item label="招新届次" htmlFor="recruit-cycle">
          <Select
            id="recruit-cycle"
            value={activeCycle}
            placeholder="默认当前届次"
            options={options.map((value) => ({ value, label: recruitCycleLabel(value) }))}
            disabled={loading || saving}
            onChange={(value: string) => {
              if (value === activeCycle) return;
              reset();
              setCycle(value);
            }}
          />
        </Form.Item>
        {loading && <Spin />}
        {loadError && (
          <Alert type="error" showIcon message="读取报名截止时间失败，请刷新重试" />
        )}
        {snapshot && (
          <>
            <Form.Item label="当前截止时间">
              <Typography.Text>
                {snapshot.deadline
                  ? `${snapshot.deadline}（UTC+8）`
                  : '未设置，不限制截止时间'}
                {snapshot.rev === 0 && snapshot.deadline ? '（默认值）' : ''}
              </Typography.Text>
            </Form.Item>
            <Form.Item
              label="新截止时间（北京时间）"
              htmlFor="recruit-deadline"
              help="请选择日期和时间，秒数未填写时按 00 处理。"
            >
              <Input
                id="recruit-deadline"
                type="datetime-local"
                step={1}
                value={input}
                disabled={saving || needsRefresh}
                onChange={(event) => setInput(event.target.value)}
              />
            </Form.Item>
          </>
        )}
        {needsRefresh && (
          <Alert
            type="warning"
            showIcon
            message="当前数据可能已变化"
            description="请刷新读取最新截止时间和版本号，再重新确认并保存。"
            style={{ marginBottom: 16 }}
          />
        )}
        <Space>
          <Button disabled={loading || saving} onClick={reload}>
            刷新
          </Button>
          <Popconfirm
            title={
              snapshot
                ? `确认修改${recruitCycleLabel(snapshot.cycle)}的报名截止时间？`
                : '确认修改报名截止时间？'
            }
            description={deadline ? `${deadline}（北京时间）` : undefined}
            onConfirm={() => void save()}
            okText="确认保存"
            cancelText="取消"
            disabled={!canSave}
          >
            <Button type="primary" disabled={!canSave} loading={saving}>
              保存
            </Button>
          </Popconfirm>
        </Space>
      </Form>
    </Space>
  );
};

export default RecruitDeadline;
