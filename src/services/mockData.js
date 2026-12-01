const now = Date.now()
const min = 60 * 1000
const hour = 60 * min
const day = 24 * hour

export function createMockState(selfUser) {
  const me = {
    id: selfUser.id || 'u-local-self',
    name: selfUser.name || '本机用户',
    empId: selfUser.empId || 'E1001',
    dept: selfUser.dept || '技术研发部',
    ip: selfUser.ip || '192.168.10.15',
    status: selfUser.status || 'online',
    avatarColor: '#2F7CF6',
    online: true
  }

  const contacts = [
    me,
    {
      id: 'u-chenmo',
      name: '陈默',
      empId: 'E1002',
      dept: '系统架构组',
      ip: '192.168.10.21',
      status: 'online',
      avatarColor: '#3B82F6',
      online: true
    },
    {
      id: 'u-linxiaofeng',
      name: '林晓峰',
      empId: 'E1008',
      dept: '核心研发组',
      ip: '192.168.10.28',
      status: 'online',
      avatarColor: '#2B7CD3',
      online: true
    },
    {
      id: 'u-zhouzihan',
      name: '周子涵',
      empId: 'E1015',
      dept: '安全运维组',
      ip: '192.168.10.45',
      status: 'online',
      avatarColor: '#0EA5E9',
      online: true
    },
    {
      id: 'u-suwanqing',
      name: '苏婉清',
      empId: 'E1021',
      dept: '产品设计组',
      ip: '192.168.10.61',
      status: 'online',
      avatarColor: '#10B981',
      online: true
    },
    {
      id: 'u-zhaojianguo',
      name: '赵建国',
      empId: 'E1033',
      dept: '网络保障组',
      ip: '192.168.10.83',
      status: 'online',
      avatarColor: '#6366F1',
      online: true
    },
    {
      id: 'u-wusiyuan',
      name: '吴思远',
      empId: 'E1042',
      dept: '质量测试组',
      ip: '192.168.10.90',
      status: 'online',
      avatarColor: '#F59E0B',
      online: true
    },
    {
      id: 'u-zhengyuxuan',
      name: '郑宇轩',
      empId: 'E1051',
      dept: '前端交互组',
      ip: '192.168.10.104',
      status: 'busy',
      avatarColor: '#EC4899',
      online: false
    },
    {
      id: 'u-huangjiaqi',
      name: '黄佳琪',
      empId: 'E1057',
      dept: '项目交付部',
      ip: '192.168.10.118',
      status: 'online',
      avatarColor: '#14B8A6',
      online: true
    },
    {
      id: 'u-sunwenbo',
      name: '孙文博',
      empId: 'E1064',
      dept: '综合管理部',
      ip: '192.168.10.132',
      status: 'online',
      avatarColor: '#2F7CF6',
      online: true
    }
  ]

  const sessions = [
    {
      id: 'dm-linxiaofeng',
      type: 'dm',
      name: '',
      memberIds: [me.id, 'u-linxiaofeng'],
      unreadCount: 0,
      hasMention: false,
      muted: false,
      updatedAt: now - 12 * min
    },
    {
      id: 'group-xinchuang',
      type: 'group',
      name: '信创终端联调群',
      memberIds: [
        me.id,
        'u-chenmo',
        'u-linxiaofeng',
        'u-zhouzihan',
        'u-suwanqing',
        'u-zhaojianguo',
        'u-wusiyuan',
        'u-huangjiaqi',
        'u-sunwenbo'
      ],
      unreadCount: 0,
      hasMention: false,
      muted: false,
      updatedAt: now - 3 * min
    },
    {
      id: 'dm-chenmo',
      type: 'dm',
      name: '',
      memberIds: [me.id, 'u-chenmo'],
      unreadCount: 2,
      hasMention: false,
      muted: false,
      updatedAt: now - 38 * min
    },
    {
      id: 'group-sec-ops',
      type: 'group',
      name: '内网安全运维组',
      memberIds: [
        me.id,
        'u-zhouzihan',
        'u-zhaojianguo',
        'u-chenmo',
        'u-linxiaofeng',
        'u-wusiyuan'
      ],
      unreadCount: 1,
      hasMention: true,
      muted: true,
      updatedAt: now - 52 * min
    },
    {
      id: 'group-dev1',
      type: 'group',
      name: '研发一部日常沟通',
      memberIds: [
        me.id,
        'u-linxiaofeng',
        'u-suwanqing',
        'u-zhengyuxuan',
        'u-wusiyuan'
      ],
      unreadCount: 5,
      hasMention: false,
      muted: false,
      updatedAt: now - 2 * hour
    },
    {
      id: 'group-delivery',
      type: 'group',
      name: '项目交付协同群',
      memberIds: [
        me.id,
        'u-huangjiaqi',
        'u-sunwenbo',
        'u-chenmo',
        'u-suwanqing'
      ],
      unreadCount: 0,
      hasMention: false,
      muted: false,
      updatedAt: now - 1 * day - 2 * hour
    }
  ]

  const messages = {
    'dm-linxiaofeng': [
      {
        id: 'm-lxf-1',
        sessionId: 'dm-linxiaofeng',
        senderId: 'u-linxiaofeng',
        senderName: '林晓峰',
        msgType: 'text',
        content: '局域网直连发现模块已经调试好了，开箱就能看到同网段在线同事。',
        timestamp: now - 45 * min,
        status: 'read',
        recalled: false
      },
      {
        id: 'm-lxf-2',
        sessionId: 'dm-linxiaofeng',
        senderId: me.id,
        senderName: me.name,
        msgType: 'text',
        content: '收到，我在统信 UOS 64位终端上验证一下文件自动接收和热键截图。',
        timestamp: now - 30 * min,
        status: 'read',
        recalled: false
      },
      {
        id: 'm-lxf-3',
        sessionId: 'dm-linxiaofeng',
        senderId: 'u-linxiaofeng',
        senderName: '林晓峰',
        msgType: 'text',
        content: '好的，白名单网段默认放通了 192.168.0.0/16，有问题随时在群里同步。',
        timestamp: now - 12 * min,
        status: 'read',
        recalled: false
      }
    ],
    'group-xinchuang': [
      {
        id: 'm-xc-1',
        sessionId: 'group-xinchuang',
        senderId: 'u-chenmo',
        senderName: '陈默',
        msgType: 'text',
        content: '各位同事，新版客户端已经支持免服务端自动发现，打开即可直接聊天。',
        timestamp: now - 25 * min,
        status: 'read',
        recalled: false
      },
      {
        id: 'm-xc-2',
        sessionId: 'group-xinchuang',
        senderId: 'u-wusiyuan',
        senderName: '吴思远',
        msgType: 'text',
        content: '刚才发错版本说明了',
        timestamp: now - 3 * min,
        status: 'read',
        recalled: true,
        recalledBy: '吴思远'
      }
    ],
    'dm-chenmo': [
      {
        id: 'm-cm-1',
        sessionId: 'dm-chenmo',
        senderId: 'u-chenmo',
        senderName: '陈默',
        msgType: 'text',
        content: '系统设置里可以自定义绑定网卡和默认端口，多网卡环境记得选一下内网网卡。',
        timestamp: now - 39 * min,
        status: 'sent',
        recalled: false
      },
      {
        id: 'm-cm-2',
        sessionId: 'dm-chenmo',
        senderId: 'u-chenmo',
        senderName: '陈默',
        msgType: 'file',
        content:
          'data:text/plain;charset=utf-8,' +
          encodeURIComponent('NVV Link 内网部署检查清单\n1. 确认白名单网段已放行\n2. 确认 UDP 41234 端口局域网可达\n3. 确认文件自动接收目录可写'),
        fileName: '内网联调检查清单.txt',
        fileSize: 1536,
        mimeType: 'text/plain',
        timestamp: now - 38 * min,
        status: 'sent',
        recalled: false
      }
    ],
    'group-sec-ops': [
      {
        id: 'm-so-1',
        sessionId: 'group-sec-ops',
        senderId: 'u-zhouzihan',
        senderName: '周子涵',
        msgType: 'text',
        mentions: ['all'],
        content: '@所有人 请确认各终端仅在白名单内网网段内收发消息，禁止跨外网映射。',
        timestamp: now - 52 * min,
        status: 'sent',
        recalled: false
      }
    ],
    'group-dev1': [
      {
        id: 'm-d1-1',
        sessionId: 'group-dev1',
        senderId: 'u-suwanqing',
        senderName: '苏婉清',
        msgType: 'text',
        content: '三栏式界面细节和快捷键锁定功能已经更新，大家可以测试体验。',
        timestamp: now - 2 * hour,
        status: 'sent',
        recalled: false
      }
    ],
    'group-delivery': [
      {
        id: 'm-dl-1',
        sessionId: 'group-delivery',
        senderId: 'u-huangjiaqi',
        senderName: '黄佳琪',
        msgType: 'text',
        content: '本周交付的离线安装包（.deb）已经完成验证，双击即可安装使用。',
        timestamp: now - 1 * day - 2 * hour,
        status: 'read',
        recalled: false
      }
    ]
  }

  return { me, contacts, sessions, messages }
}

export const MOCK_AUTO_REPLIES = [
  '收到，我这边已经同步确认了 👍',
  '好的，我看下细节后马上回复你',
  '没问题，统信 UOS 端这边刚刚测试一切正常',
  'OK，已收到，有进展随时内网沟通'
]
