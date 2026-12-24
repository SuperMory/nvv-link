import { describe, it, expect, vi } from 'vitest'
import zlib from 'zlib'
import {
  formatSessionTime,
  formatMessageTime,
  formatHM,
  formatHMS,
  formatBeijingDate,
  formatFileDate,
  formatFileGroupLabel,
  formatBackupStamp,
  isSameDay,
  shouldShowTimestamp,
  formatFileSize
} from '../src/utils/time'
import { getAvatarColor, getShortName } from '../src/utils/avatar'
import { createMockState } from '../src/services/mockData'
import { buildArArchive, buildTarGz } from '../scripts/build-deb.mjs'
import { isIpInCidr, isIpInSubnets, resolvePeerSaveTarget } from '../electron/lanP2p.cjs'
import { parseIpmsgPacket, buildIpmsgPacket } from '../electron/ipmsgCompat.cjs'
import { sanitizeFilename, resolveSafeChildPath } from '../electron/pathSecurity.cjs'
import { useImStore } from '../src/stores/useImStore'
import { AVATAR_PRESETS, resolveAvatarUrl } from '../src/utils/avatarPresets'
import { compareVersions, isVersionOlderThan } from '../src/utils/version'
import { splitTextWithColorEmojis } from '../src/utils/colorEmojis'
import { renderSimpleMarkdown } from '../src/utils/markdown'

describe('Time formatting & grouping utilities', () => {
  it('groups timestamps exceeding 5 minutes', () => {
    const t0 = new Date('2026-11-25T08:26:00').getTime()
    const t1 = new Date('2026-11-25T08:29:00').getTime()
    const t2 = new Date('2026-11-25T08:35:00').getTime()

    expect(shouldShowTimestamp(null, t0)).toBe(true)
    expect(shouldShowTimestamp(t0, t1)).toBe(false)
    expect(shouldShowTimestamp(t1, t2)).toBe(true)
  })

  it('formats file size human-readably', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(2048)).toBe('2.0 KB')
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.00 MB')
  })

  it('formats session and message timestamps cleanly', () => {
    const now = Date.now()
    expect(formatSessionTime(now - 10 * 1000)).toBe('刚刚')
    expect(formatSessionTime(now - 3 * 60 * 1000)).toBe('3分钟前')
    expect(formatMessageTime(now)).toMatch(/^\d{2}:\d{2}$/)
  })

  it('always formats timestamps in Beijing Time (UTC+8)', () => {
    // 2026-12-10 02:21:48 UTC === 2026-12-10 10:21:48 Beijing Time
    const bjMorning = Date.UTC(2026, 11, 10, 2, 21, 48)
    // 2026-12-09 16:30:00 UTC === 2026-12-10 00:30:00 Beijing Time (same Beijing day!)
    const bjMidnight = Date.UTC(2026, 11, 9, 16, 30, 0)
    // 2026-12-09 15:50:00 UTC === 2026-12-09 23:50:00 Beijing Time (yesterday in Beijing!)
    const bjYesterday = Date.UTC(2026, 11, 9, 15, 50, 0)

    expect(formatHM(bjMorning)).toBe('10:21')
    expect(formatHMS(bjMorning)).toBe('10:21:48')
    expect(formatBeijingDate(bjMorning)).toBe('2026-12-10')
    expect(formatBeijingDate(bjMidnight)).toBe('2026-12-10')
    expect(formatBeijingDate(bjYesterday)).toBe('2026-12-09')
    expect(formatBackupStamp(bjMorning)).toBe('20261210-1021')

    expect(isSameDay(bjMorning, bjMidnight)).toBe(true)
    expect(isSameDay(bjMorning, bjYesterday)).toBe(false)

    expect(formatMessageTime(bjMidnight, bjMorning)).toBe('00:30')
    expect(formatMessageTime(bjYesterday, bjMorning)).toBe('昨天 23:50')
    expect(formatSessionTime(bjMidnight, bjMorning)).toBe('00:30')
    expect(formatSessionTime(bjYesterday, bjMorning)).toBe('昨天')

    expect(formatFileDate(bjMidnight, bjMorning)).toBe('00:30')
    expect(formatFileDate(bjYesterday, bjMorning)).toBe('2026年12月9日')
    expect(formatFileGroupLabel(bjMidnight, bjMorning)).toBe('今天')
    expect(formatFileGroupLabel(bjYesterday, bjMorning)).toBe('2026年12月')
  })
})

describe('Avatar helpers', () => {
  it('extracts 2-char Chinese short name and deterministic color', () => {
    expect(getShortName('许健鹏')).toBe('健鹏')
    expect(getShortName('张工')).toBe('张工')
    expect(getShortName('Alice')).toBe('AL')
    expect(getAvatarColor('许健鹏')).toBe(getAvatarColor('许健鹏'))
  })
})

describe('Mock dataset integrity', () => {
  it('creates valid enterprise contacts, sessions, and messages without reference image names', () => {
    const mock = createMockState({ name: '测试员', empId: 'E9999' })
    expect(mock.me.name).toBe('测试员')
    expect(mock.contacts.length).toBeGreaterThanOrEqual(8)
    expect(mock.sessions.some((s) => s.type === 'group' && s.memberIds.length >= 5)).toBe(true)
    expect(mock.messages['dm-linxiaofeng'].length).toBeGreaterThanOrEqual(3)
    const serialized = JSON.stringify(mock)
    expect(serialized).not.toContain('许健鹏')
    expect(serialized).not.toContain('莫志虎')
    expect(serialized).not.toContain('南网绿能云')
  })
})

describe('LAN P2P whitelist subnet matching', () => {
  it('matches IPs against CIDR whitelist subnets accurately', () => {
    expect(isIpInCidr('192.168.10.25', '192.168.10.0/24')).toBe(true)
    expect(isIpInCidr('192.168.11.25', '192.168.10.0/24')).toBe(false)
    expect(isIpInSubnets('10.20.30.40', ['192.168.0.0/16', '10.0.0.0/8'])).toBe(true)
    expect(isIpInSubnets('8.8.8.8', ['192.168.0.0/16', '10.0.0.0/8'])).toBe(false)
  })
})

describe('IPMsg (2425) protocol compatibility', () => {
  it('builds and parses UTF-8 IPMsg packets accurately', () => {
    const raw = buildIpmsgPacket({
      packetNo: '1001',
      senderName: '张三',
      hostName: 'PC-01',
      command: 0x00800120,
      extra: '飞鸽测试消息',
      useUtf8: true
    })
    const parsed = parseIpmsgPacket(raw)
    expect(parsed.senderName).toBe('张三')
    expect(parsed.hostName).toBe('PC-01')
    expect(parsed.mode).toBe(0x20)
    expect(parsed.supportsUtf8).toBe(true)
    expect(parsed.body).toBe('飞鸽测试消息')
  })

  it('builds and parses legacy GBK IPMsg packets for FeiQ/IPMsg/NeiWangTong', () => {
    const raw = buildIpmsgPacket({
      packetNo: '1002',
      senderName: '李四',
      hostName: 'PC-02',
      command: 0x0120,
      extra: '飞秋内网通GBK测试',
      useUtf8: false
    })
    const parsed = parseIpmsgPacket(raw)
    expect(parsed.senderName).toBe('李四')
    expect(parsed.hostName).toBe('PC-02')
    expect(parsed.mode).toBe(0x20)
    expect(parsed.supportsUtf8).toBe(false)
    expect(parsed.body).toBe('飞秋内网通GBK测试')
  })
})

describe('Debian .deb archive builder', () => {
  it('produces valid ar header and gzipped USTAR tar entries', () => {
    const tgz = buildTarGz([
      { type: 'dir', name: './', mode: 0o755 },
      { type: 'file', name: './control', mode: 0o644, data: Buffer.from('Package: nvv-link\n') }
    ])
    const tar = zlib.gunzipSync(tgz)
    expect(tar.slice(257, 263).toString('ascii')).toBe('ustar\0')
    expect(tar.slice(0, 2).toString('utf8')).toBe('./')

    const deb = buildArArchive([
      { name: 'debian-binary', data: Buffer.from('2.0\n') },
      { name: 'control.tar.gz', data: tgz }
    ])
    expect(deb.slice(0, 8).toString('ascii')).toBe('!<arch>\n')
    expect(deb.slice(8, 21).toString('ascii')).toBe('debian-binary')
  })
})

describe('IM store exports', () => {
  it('exposes all store actions without ReferenceError', () => {
    const store = useImStore()
    expect(typeof store.toggleMuteSession).toBe('function')
    expect(typeof store.toggleSessionUnread).toBe('function')
    expect(typeof store.toggleSessionPin).toBe('function')
    expect(typeof store.hideSession).toBe('function')
    expect(typeof store.clearSessionMessages).toBe('function')
    expect(typeof store.deleteSession).toBe('function')
    expect(typeof store.updateGroupName).toBe('function')
  })

  it('updates group name cleanly and posts system notice', () => {
    const store = useImStore()
    store.state.sessions.push({
      id: 'group-test-rename',
      type: 'group',
      name: '旧群名',
      memberIds: [store.state.currentUser.id],
      updatedAt: 1000
    })
    store.updateGroupName('group-test-rename', '新群名')
    const updated = store.state.sessions.find((s) => s.id === 'group-test-rename')
    expect(updated.name).toBe('新群名')
    const msgs = store.state.messagesBySession['group-test-rename'] || []
    expect(msgs.some((m) => m.msgType === 'system' && m.content.includes('新群名'))).toBe(true)
  })
})

describe('Avatar presets, version check & color emojis', () => {
  it('provides 88 unique preset avatars and updates profile avatar', () => {
    expect(AVATAR_PRESETS.length).toBe(88)
    const ids = new Set(AVATAR_PRESETS.map((a) => a.id))
    expect(ids.size).toBe(88)
    expect(resolveAvatarUrl('preset-01')).toContain('data:image/svg+xml')
    expect(resolveAvatarUrl('preset-88')).toContain('data:image/svg+xml')

    const store = useImStore()
    store.updateProfile({ avatar: 'preset-03' })
    expect(store.state.currentUser.avatar).toBe('preset-03')
  })

  it('compares semver versions accurately', () => {
    expect(compareVersions('1.0.22', '1.0.23')).toBe(-1)
    expect(compareVersions('1.0.23', '1.0.23')).toBe(0)
    expect(isVersionOlderThan('1.0.20', '1.0.23')).toBe(true)
    expect(isVersionOlderThan('1.0.23', '1.0.23')).toBe(false)
  })

  it('splits text with full-color emoji segments', () => {
    const segs = splitTextWithColorEmojis('你好😀世界🔥')
    expect(segs.some((s) => s.type === 'emoji' && s.value === '😀')).toBe(true)
    expect(segs.some((s) => s.type === 'emoji' && s.value === '🔥')).toBe(true)
  })
})

describe('Security boundaries & group file permissions', () => {
  it('sanitizes filenames and blocks path traversal', () => {
    expect(sanitizeFilename('..\\..\\Windows\\evil.exe')).toBe('.._.._Windows_evil.exe'.replace(/^\.+/, ''))
    expect(sanitizeFilename('..', 'fallback.bin')).toBe('fallback.bin')
    const safePath = resolveSafeChildPath('/tmp/nvv-base', '../group', '../../secret.txt')
    expect(safePath.startsWith(require('path').resolve('/tmp/nvv-base'))).toBe(true)
  })

  it('enforces group owner or uploader permission on deleteGroupFile', async () => {
    const store = useImStore()
    store.state.sessions.push({
      id: 'group-sec-test',
      type: 'group',
      name: '安全测试群',
      ownerId: 'owner-1',
      memberIds: ['owner-1', 'uploader-1', store.state.currentUser.id],
      groupFiles: [
        { id: 'gf-other', fileName: 'other.txt', fileSize: 10, uploaderId: 'uploader-1', uploaderName: 'A' },
        { id: 'gf-mine', fileName: 'mine.txt', fileSize: 10, uploaderId: store.state.currentUser.id, uploaderName: '我' }
      ]
    })
    // Current user is neither owner nor uploader of gf-other -> must NOT delete
    await store.deleteGroupFile('group-sec-test', 'gf-other')
    let g = store.state.sessions.find((s) => s.id === 'group-sec-test')
    expect(g.groupFiles.some((f) => f.id === 'gf-other')).toBe(true)

    // Current user is uploader of gf-mine -> allowed to delete
    await store.deleteGroupFile('group-sec-test', 'gf-mine')
    g = store.state.sessions.find((s) => s.id === 'group-sec-test')
    expect(g.groupFiles.some((f) => f.id === 'gf-mine')).toBe(false)
  })

  it('preserves independent drafts per chat session', () => {
    const store = useImStore()
    store.setSessionDraft('dm-a', '给A的未发送草稿', null)
    store.setSessionDraft('dm-b', '给B的紧急回复', null)
    expect(store.getSessionDraft('dm-a').text).toBe('给A的未发送草稿')
    expect(store.getSessionDraft('dm-b').text).toBe('给B的紧急回复')
    store.setSessionDraft('dm-b', '', null)
    expect(store.getSessionDraft('dm-b').text).toBe('')
    expect(store.getSessionDraft('dm-a').text).toBe('给A的未发送草稿')
  })

  it('deletes messages and pins/unpins group messages cleanly', () => {
    const store = useImStore()
    store.state.sessions.push({
      id: 'group-pin-test',
      type: 'group',
      name: '置顶测试群',
      memberIds: [store.state.currentUser.id]
    })
    const m1 = { id: 'm-1', sessionId: 'group-pin-test', senderId: store.state.currentUser.id, msgType: 'text', content: '置顶内容' }
    const m2 = { id: 'm-2', sessionId: 'group-pin-test', senderId: store.state.currentUser.id, msgType: 'text', content: '待删除内容' }
    store.state.messagesBySession['group-pin-test'] = [m1, m2]

    store.togglePinGroupMessage('group-pin-test', m1)
    expect(store.state.sessions.find((s) => s.id === 'group-pin-test').pinnedMessage?.id).toBe('m-1')

    store.deleteMessage('group-pin-test', 'm-2')
    expect(store.state.messagesBySession['group-pin-test'].map((m) => m.id)).toEqual(['m-1'])

    store.deleteMessage('group-pin-test', 'm-1')
    expect(store.state.sessions.find((s) => s.id === 'group-pin-test').pinnedMessage).toBeNull()
  })

  it('auto-restores sessions and messages from disk chat-store on empty local cache', async () => {
    const diskSnapshot = {
      savedAt: Date.now(),
      profile: {
        currentUser: { id: 'u-disk-self', name: 'DiskUser', status: 'online' },
        mode: 'lan',
        onboarded: true
      },
      contacts: [{ id: 'u-disk-peer', name: '同事A', ip: '172.26.1.10', online: false }],
      sessions: [
        {
          id: 'dm-disk-peer',
          type: 'dm',
          name: '同事A',
          peerIp: '172.26.1.10',
          memberIds: ['u-disk-self', 'u-disk-peer'],
          unreadCount: 0,
          updatedAt: 1700000005000
        }
      ],
      messagesBySession: {
        'dm-disk-peer': [
          {
            id: 'msg-disk-1',
            sessionId: 'dm-disk-peer',
            senderId: 'u-disk-peer',
            msgType: 'text',
            content: '历史消息测试',
            timestamp: 1700000005000
          }
        ]
      },
      favoriteStickers: []
    }

    globalThis.window = {
      addEventListener: () => {},
      electronAPI: {
        isElectron: true,
        isMaximized: async () => false,
        onMaximizedChange: () => () => {},
        loadChatStore: async () => diskSnapshot,
        saveChatStore: async () => true,
        getDesktopConfig: async () => ({}),
        getDesktopInfo: async () => ({ version: '1.1.5', localIps: ['172.16.1.2'] }),
        getLanStatus: async () => ({ localIp: '172.16.1.2' }),
        updateLanUser: async () => ({}),
        getLanPeers: async () => [],
        onLanPeersUpdate: () => () => {},
        onLanIncomingEvent: () => () => {},
        onOpenSession: () => () => {},
        onScreenshotCaptured: () => () => {}
      }
    }

    vi.resetModules()
    const { useImStore } = await import('../src/stores/useImStore.js')
    const store = useImStore()
    store.state.mode = 'lan'
    await store.initStore().catch(() => {})

    expect(store.state.sessions.some((s) => s.id === 'dm-disk-peer')).toBe(true)
    expect(store.state.messagesBySession['dm-disk-peer']?.length).toBe(1)
    expect(store.state.messagesBySession['dm-disk-peer'][0].content).toBe('历史消息测试')
    expect(store.state.activeSessionId).toBe('dm-disk-peer')
    expect(store.state.showOnboarding).toBe(false)

    delete globalThis.window
  })

  it('prevents deleted group files from resurrecting and supports merged/individual multi-forwarding', async () => {
    vi.resetModules()
    const { useImStore } = await import('../src/stores/useImStore.js')
    const store = useImStore()
    const selfId = store.state.currentUser.id

    const group = {
      id: 'group-tombstone-test',
      type: 'group',
      name: '墓碑测试群',
      ownerId: selfId,
      memberIds: [selfId, 'u-peer-1'],
      groupFiles: [
        { id: 'gf-keep', fileName: 'keep.txt', uploaderId: selfId, uploadedAt: 2 },
        { id: 'gf-del', fileName: 'del.txt', uploaderId: 'u-peer-1', uploadedAt: 1 }
      ]
    }
    const targetDm = {
      id: 'dm-forward-target',
      type: 'dm',
      name: '接收同事',
      memberIds: [selfId, 'u-peer-1'],
      updatedAt: 1
    }
    store.state.sessions.push(group, targetDm)
    store.state.messagesBySession['group-tombstone-test'] = []
    store.state.messagesBySession['dm-forward-target'] = []

    await store.deleteGroupFile('group-tombstone-test', 'gf-del')
    expect(group.groupFiles.map((f) => f.id)).toEqual(['gf-keep'])
    expect(group.deletedGroupFileIds).toContain('gf-del')

    // Simulate stale backup/sync carrying the deleted file again
    await store.importBackupData(
      {
        sessions: [
          {
            id: 'group-tombstone-test',
            type: 'group',
            groupFiles: [
              { id: 'gf-keep', fileName: 'keep.txt', uploaderId: selfId, uploadedAt: 2 },
              { id: 'gf-del', fileName: 'del.txt', uploaderId: 'u-peer-1', uploadedAt: 1 }
            ]
          }
        ],
        messagesBySession: {}
      },
      { silent: true }
    )
    expect(group.groupFiles.map((f) => f.id)).toEqual(['gf-keep'])

    // Test merged & individual multi-forwarding
    const sampleMsgs = [
      { id: 'f-1', senderId: selfId, msgType: 'text', content: '第一条', timestamp: 100 },
      { id: 'f-2', senderId: 'u-peer-1', senderName: '李四', msgType: 'text', content: '第二条', timestamp: 200 }
    ]
    await store.forwardMessagesToTargets(sampleMsgs, [{ kind: 'session', id: 'dm-forward-target' }], {
      mode: 'merged',
      title: '测试聊天记录'
    })
    const afterMerged = store.state.messagesBySession['dm-forward-target']
    expect(afterMerged.length).toBe(1)
    expect(afterMerged[0].msgType).toBe('forward')
    expect(afterMerged[0].forwardItems.length).toBe(2)

    await store.forwardMessagesToTargets(sampleMsgs, [{ kind: 'session', id: 'dm-forward-target' }], {
      mode: 'individual'
    })
    expect(store.state.messagesBySession['dm-forward-target'].length).toBe(3)
  })

  it('persists WeChat-style sharded JSONL logs, externalizes base64 media, and pages older history', async () => {
    const os = await import('os')
    const fs = await import('fs')
    const path = await import('path')
    const chatStorageV2 = await import('../electron/chatStorageV2.cjs')

    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'nvv-storage-v2-'))
    const primaryDir = path.join(tempRoot, 'primary')
    const fallbackDir = path.join(tempRoot, 'fallback')
    fs.mkdirSync(primaryDir, { recursive: true })
    fs.mkdirSync(fallbackDir, { recursive: true })

    // >1KB base64 PNG dataUrl
    const largeRaw = Buffer.alloc(1500, 65).toString('base64')
    const fakeDataUrl = `data:image/png;base64,${largeRaw}`

    // Create 75 messages in legacy chat-store.json (message 70 carries image)
    const legacyMsgs = []
    for (let i = 1; i <= 75; i++) {
      legacyMsgs.push({
        id: `m-${i}`,
        sessionId: 'dm-v2-peer',
        senderId: i % 2 === 0 ? 'self-1' : 'peer-1',
        msgType: i === 70 ? 'image' : 'text',
        content: i === 70 ? fakeDataUrl : `hello-${i}`,
        timestamp: 1000 + i
      })
    }
    const legacyFile = path.join(primaryDir, 'chat-store.json')
    fs.writeFileSync(
      legacyFile,
      JSON.stringify({
        savedAt: 5000,
        profile: { currentUser: { id: 'self-1', name: 'Me' }, mode: 'lan', onboarded: true },
        contacts: [],
        sessions: [{ id: 'dm-v2-peer', type: 'dm', name: 'Peer', memberIds: ['self-1', 'peer-1'], updatedAt: 5000 }],
        messagesBySession: { 'dm-v2-peer': legacyMsgs },
        favoriteStickers: [fakeDataUrl]
      }),
      'utf8'
    )

    const loaded = chatStorageV2.loadChatStoreV2({
      primaryDir,
      fallbackDir,
      loadLegacyFn: () => JSON.parse(fs.readFileSync(legacyFile, 'utf8')),
      tailLimit: 60
    })

    expect(loaded.version).toBe(2)
    expect(loaded.recentMessagesBySession['dm-v2-peer'].length).toBe(60)
    expect(loaded.sessionHistoryMeta['dm-v2-peer'].totalCount).toBe(75)
    expect(loaded.sessionHistoryMeta['dm-v2-peer'].hasMore).toBe(true)

    const imgMsg = loaded.recentMessagesBySession['dm-v2-peer'].find((m) => m.id === 'm-70')
    expect(imgMsg.content.startsWith('nvv-media://local/')).toBe(true)
    expect(loaded.meta.favoriteStickers[0]).toBe(imgMsg.content) // deduplicated via SHA1

    // Page older 15 messages
    const older = chatStorageV2.loadSessionOlderMessages({
      primaryDir,
      fallbackDir,
      sessionId: 'dm-v2-peer',
      loadedCount: 60,
      limit: 80
    })
    expect(older.messages.length).toBe(15)
    expect(older.messages[0].id).toBe('m-1')
    expect(older.hasMore).toBe(false)

    // Incremental append + patch + read_ack + delete
    const diag = chatStorageV2.applyPersistDelta({
      primaryDir,
      fallbackDir,
      delta: {
        appends: [
          {
            sessionId: 'dm-v2-peer',
            msg: {
              id: 'm-76',
              sessionId: 'dm-v2-peer',
              senderId: 'self-1',
              msgType: 'image',
              content: fakeDataUrl,
              timestamp: 2000
            }
          }
        ],
        patches: [{ sessionId: 'dm-v2-peer', id: 'm-75', patch: { recalled: true, recalledBy: 'Peer' } }],
        readAcks: [{ sessionId: 'dm-v2-peer', senderId: 'self-1', readerId: 'peer-1', messageIds: ['m-76'] }],
        deletes: [{ sessionId: 'dm-v2-peer', id: 'm-1' }],
        meta: loaded.meta
      }
    })
    expect(diag.ok).toBe(true)

    const reloaded = chatStorageV2.loadChatStoreV2({ primaryDir, fallbackDir, tailLimit: 60 })
    expect(reloaded.sessionHistoryMeta['dm-v2-peer'].totalCount).toBe(75) // +1 (m-76) -1 (m-1)
    const m75 = reloaded.recentMessagesBySession['dm-v2-peer'].find((m) => m.id === 'm-75')
    const m76 = reloaded.recentMessagesBySession['dm-v2-peer'].find((m) => m.id === 'm-76')
    expect(m75.recalled).toBe(true)
    expect(m76.status).toBe('read')
    expect(m76.content).toBe(imgMsg.content)

    // Hydration restores data:image/... transiently for outbound LAN send
    const hydrated = chatStorageV2.hydrateObjectMediaClone(m76, [primaryDir, fallbackDir])
    expect(hydrated.content).toBe(fakeDataUrl)

    fs.rmSync(tempRoot, { recursive: true, force: true })
  })
})

describe('Simple Markdown renderer for release notes', () => {
  it('renders headings, nested lists, inline code, bold, links, and escapes raw HTML', () => {
    const md = [
      '## NVV-Link v1.1.18 更新日志',
      '',
      '### ✨ 新增功能',
      '- **独立「聊天文件」管理窗口** (`ChatFilesModal` & `chatStorageV2`)：',
      '  - 支持聚合全部会话文件；',
      '  - 查看 [GitHub](https://github.com/moryHub/nvv-link)',
      '',
      '<script>alert(1)</script>'
    ].join('\n')

    const html = renderSimpleMarkdown(md)
    expect(html).toContain('<h2>NVV-Link v1.1.18 更新日志</h2>')
    expect(html).toContain('<h3>✨ 新增功能</h3>')
    expect(html).toContain('<strong>独立「聊天文件」管理窗口</strong>')
    expect(html).toContain('<code>ChatFilesModal</code>')
    expect(html).toContain('<ul><li><strong>独立「聊天文件」管理窗口</strong>')
    expect(html).toContain('<ul><li>支持聚合全部会话文件；</li>')
    expect(html).toContain('<a href="https://github.com/moryHub/nvv-link" target="_blank" rel="noopener noreferrer">GitHub</a>')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
  })
})

describe('Folder transfer path resolution, remarks, friend cleanup & group kick tombstones', () => {
  it('resolves safe YYYY-MM archive paths for incoming LAN files and blocks traversal', () => {
    const path = require('path')
    const base = path.resolve('/tmp/nvv-save')
    const fixedDate = new Date(2026, 11, 17)
    const target = resolvePeerSaveTarget(base, '张三', '192.168.1.8', 'spec.pdf', '项目资料/设计文档/spec.pdf', fixedDate)
    expect(target).toBe(path.join(base, 'Files', '2026-12', '项目资料', '设计文档', 'spec.pdf'))

    const imgTarget = resolvePeerSaveTarget(base, '张三', '192.168.1.8', 'photo.png', '', fixedDate)
    expect(imgTarget).toBe(path.join(base, 'Images', '2026-12', 'photo.png'))

    const vidTarget = resolvePeerSaveTarget(base, '张三', '192.168.1.8', 'demo.mp4', '', fixedDate)
    expect(vidTarget).toBe(path.join(base, 'Videos', '2026-12', 'demo.mp4'))

    const traversal = resolvePeerSaveTarget(base, '张三', '192.168.1.8', 'evil.txt', '../../etc/evil.txt', fixedDate)
    expect(traversal.startsWith(base + path.sep)).toBe(true)
    expect(traversal).toBe(path.join(base, 'Files', '2026-12', 'etc', 'evil.txt'))
  })

  it('supports friend remarks, manual delete, and N-day inactive friend pruning', async () => {
    vi.resetModules()
    const { useImStore } = await import('../src/stores/useImStore.js')
    const store = useImStore()
    const now = Date.now()
    const dayMs = 24 * 60 * 60 * 1000

    store.state.contacts = [
      { ...store.state.currentUser, online: true },
      { id: 'u-peer-a', name: '王小明', ip: '192.168.1.10', online: true, lastSeenAt: now },
      { id: 'u-peer-old', name: '李离职', ip: '192.168.1.11', online: false, lastSeenAt: now - 40 * dayMs },
      { id: 'u-peer-recent', name: '张出差', ip: '192.168.1.12', online: false, lastSeenAt: now - 5 * dayMs }
    ]

    store.setContactRemark('u-peer-a', '项目负责人')
    expect(store.getContactDisplayName('u-peer-a')).toBe('项目负责人')
    const dmId = store.openOrCreateDm(store.getContactById('u-peer-a'))
    const dmSession = store.state.sessions.find((s) => s.id === dmId)
    expect(store.getSessionTitle(dmSession)).toBe('项目负责人')

    // Search matches both remark and original nickname
    store.state.searchQuery = '项目负责'
    expect(store.filteredContacts.value.some((c) => c.id === 'u-peer-a')).toBe(true)
    store.state.searchQuery = '王小明'
    expect(store.filteredContacts.value.some((c) => c.id === 'u-peer-a')).toBe(true)
    store.state.searchQuery = ''

    // Auto-delete inactive friends > 30 days
    store.state.autoDeleteInactiveFriends = true
    store.state.autoDeleteInactiveDays = 30
    const pruned = store.pruneInactiveContacts()
    expect(pruned).toBe(1)
    expect(store.getContactById('u-peer-old')).toBeNull()
    expect(store.getContactById('u-peer-recent')).not.toBeNull()
    expect(store.getContactById('u-peer-a')).not.toBeNull()

    // Manual delete friend removes contact and DM session
    store.deleteFriend('u-peer-a')
    expect(store.getContactById('u-peer-a')).toBeNull()
    expect(store.state.sessions.some((s) => s.id === dmId)).toBe(false)
    expect(store.state.deletedContactIds).toContain('u-peer-a')
  })

  it('prevents kicked group members like u-mx43gnyv-g6zot from resurrecting via stale sync', async () => {
    let incomingHandler = null
    globalThis.window = {
      addEventListener: () => {},
      electronAPI: {
        isElectron: true,
        isMaximized: async () => false,
        onMaximizedChange: () => () => {},
        onOpenSession: () => () => {},
        onLanPeersUpdate: () => () => {},
        onLanIncomingEvent: (cb) => {
          incomingHandler = cb
          return () => {}
        },
        onScreenshotCaptured: () => () => {},
        sendLanEvent: async () => ({ ok: true })
      }
    }

    vi.resetModules()
    const { useImStore } = await import('../src/stores/useImStore.js')
    const store = useImStore()
    store.state.mode = 'lan'
    store.bindClientEvents || (await store.initStore().catch(() => {}))

    const selfId = store.state.currentUser.id
    const kickedId = 'u-mx43gnyv-g6zot'
    const peerC = 'u-peer-c'
    const peerD = 'u-peer-d'

    store.state.contacts.push(
      { id: kickedId, name: kickedId, online: false },
      { id: peerC, name: '同事C', online: true },
      { id: peerD, name: '同事D', online: true }
    )
    store.state.sessions.push({
      id: 'group-kick-test',
      type: 'group',
      name: '测试群',
      ownerId: selfId,
      memberIds: [selfId, kickedId, peerC],
      updatedAt: 1000
    })
    store.state.messagesBySession['group-kick-test'] = []

    // Owner kicks u-mx43gnyv-g6zot while peerC is offline
    store.removeMemberFromGroup('group-kick-test', kickedId)
    const group = store.state.sessions.find((s) => s.id === 'group-kick-test')
    expect(group.memberIds).toEqual([selfId, peerC])
    expect(group.removedMembers[kickedId]).toBeGreaterThan(0)

    // Stale peerC invites peerD and broadcasts session:created still containing kickedId
    expect(typeof incomingHandler).toBe('function')
    incomingHandler({
      type: 'session:created',
      data: {
        id: 'group-kick-test',
        type: 'group',
        name: '测试群',
        ownerId: selfId,
        memberIds: [selfId, kickedId, peerC, peerD],
        updatedAt: 2000
      }
    })

    // kickedId MUST NOT resurrect, while peerD is merged in
    expect(group.memberIds).not.toContain(kickedId)
    expect(group.memberIds).toContain(peerD)

    // Stale sync_response or message:new from kickedId must also be rejected
    incomingHandler({
      type: 'session:sync_response',
      data: {
        sessionId: 'group-kick-test',
        sessionMeta: {
          id: 'group-kick-test',
          type: 'group',
          memberIds: [selfId, kickedId, peerC, peerD]
        }
      }
    })
    expect(group.memberIds).not.toContain(kickedId)

    // Re-inviting kickedId explicitly updates addedMembers and allows them back
    store.state.activeSessionId = 'group-kick-test'
    store.addMembersToActiveSession([kickedId])
    expect(group.memberIds).toContain(kickedId)

    delete globalThis.window
  })
})

describe('IPMsg / FeiQ nickname parsing', () => {
  it('extracts custom FeiQ nickname and group name from GBK BR_ENTRY/ANSENTRY packets', () => {
    const iconv = require('iconv-lite')
    const { parseIpmsgPacket } = require('../electron/ipmsgCompat.cjs')

    const gbkBuf = iconv.encode('1_lbt4_0#128#AABBCCDDEEFF:1001:Administrator:PC-202207081649:257:张三\0研发部\0', 'gbk')
    const pkt = parseIpmsgPacket(gbkBuf)
    expect(pkt).toBeTruthy()
    expect(pkt.senderName).toBe('Administrator')
    expect(pkt.nickName).toBe('张三')
    expect(pkt.groupName).toBe('研发部')
    expect(pkt.hostName).toBe('PC-202207081649')

    const emptyNickBuf = Buffer.from('1:1002:Administrator:QWZ-1:3:\0我的好友\0', 'utf8')
    const emptyPkt = parseIpmsgPacket(emptyNickBuf)
    expect(emptyPkt.nickName).toBe('Administrator')
    expect(emptyPkt.groupName).toBe('我的好友')

    const msgBuf = Buffer.from('1:1003:Administrator:QWZ-1:32:你好，请查收\0', 'utf8')
    const msgPkt = parseIpmsgPacket(msgBuf)
    expect(msgPkt.nickName).toBe('Administrator')
    expect(msgPkt.body).toBe('你好，请查收')
  })
})

describe('Enterprise read receipt watermark & stale-ID fallback', () => {
  it('respects readUpToTs watermark, resolves DM by readerIp, and marks prior msgs read on reply', async () => {
    vi.resetModules()
    let incomingHandler = null
    globalThis.window = {
      addEventListener: vi.fn(),
      electronAPI: {
        isElectron: true,
        platform: 'win32',
        arch: 'x64',
        isMaximized: async () => false,
        getDesktopConfig: async () => ({}),
        getDesktopInfo: async () => ({ localIps: ['192.168.1.5'] }),
        getLanStatus: async () => ({ localIp: '192.168.1.5' }),
        getLanPeers: async () => [],
        seedLanPeerIps: async () => {},
        loadChatStoreV2: async () => ({ ok: true, meta: {}, recentMessagesBySession: {}, sessionHistoryMeta: {} }),
        loadChatStore: async () => null,
        persistChatDelta: async () => ({ ok: true }),
        onMaximizedChange: () => () => {},
        onOpenSession: () => () => {},
        onTrayIgnoreAll: () => () => {},
        onLanPeersUpdate: () => () => {},
        onLanIncomingEvent: (cb) => {
          incomingHandler = cb
          return () => {}
        },
        onIpmsgIncomingMessage: () => () => {},
        onIpmsgPeersUpdate: () => () => {},
        onScreenshotCaptured: () => () => {},
        onSettingsTabSwitch: () => () => {},
        sendLanEvent: vi.fn(async () => ({ ok: true })),
        setUnreadCount: () => {},
        updateLanUser: async () => {}
      }
    }

    const { useImStore } = await import('../src/stores/useImStore.js')
    const store = useImStore()
    store.state.mode = 'lan'
    await store.initStore().catch(() => {})
    const selfId = store.state.currentUser.id
    const peerId = 'u-peer-read-1'
    const peerIp = '192.168.1.88'
    store.state.contacts = [
      { ...store.state.currentUser, online: true },
      { id: peerId, name: '李工', ip: peerIp, online: true }
    ]
    const sid = `dm-${[selfId, peerId].sort().join('__')}`
    store.state.sessions = [
      { id: sid, type: 'dm', name: '李工', peerIp, memberIds: [selfId, peerId], unreadCount: 0, updatedAt: 1000 }
    ]
    store.state.messagesBySession[sid] = [
      { id: 'm-old', sessionId: sid, senderId: selfId, msgType: 'text', content: '早', timestamp: 1000, status: 'sent', recalled: false },
      { id: 'm-new', sessionId: sid, senderId: selfId, msgType: 'text', content: '刚发', timestamp: 2000, status: 'sent', recalled: false }
    ]

    // Stale sessionId from peer with readerIp fallback + readUpToTs watermark = 1500
    incomingHandler({
      type: 'message:read_ack',
      data: {
        sessionId: 'dm-stale-id',
        readerId: peerId,
        readerIp: peerIp,
        readUpToTs: 1500
      }
    })
    expect(store.state.messagesBySession[sid][0].status).toBe('read')
    expect(store.state.messagesBySession[sid][1].status).toBe('sent')

    // Peer replies at timestamp 2500 -> marks m-new as read automatically
    incomingHandler({
      type: 'message:new',
      data: {
        id: 'm-reply',
        sessionId: sid,
        senderId: peerId,
        senderIp: peerIp,
        msgType: 'text',
        content: '收到',
        timestamp: 2500,
        status: 'sent',
        recalled: false
      }
    })
    expect(store.state.messagesBySession[sid].find((m) => m.id === 'm-new').status).toBe('read')

    delete globalThis.window
  })
})

describe('Efficiency tools backup & theme mode helpers', () => {
  it('exports and merges efficiencyTools backup and normalizes theme modes', async () => {
    const storeMap = new Map()
    globalThis.localStorage = {
      getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, String(v))
    }
    globalThis.localStorage.setItem('nvv_quick_notes_v1', JSON.stringify([{ id: 'n1', title: '备忘1', content: 'A' }]))
    globalThis.localStorage.setItem('nvv_todo_items_v1', JSON.stringify([{ id: 't1', text: '待办1', done: false }]))
    globalThis.localStorage.setItem('nvv_favorite_tools_v1', JSON.stringify(['builtin-notes']))

    vi.resetModules()
    const { useImStore } = await import('../src/stores/useImStore.js')
    const { normalizeThemeMode } = await import('../src/utils/theme.js')
    expect(normalizeThemeMode('dark')).toBe('dark')
    expect(normalizeThemeMode('system')).toBe('system')
    expect(normalizeThemeMode('invalid')).toBe('light')

    const store = useImStore()
    const snap = store.exportBackupData()
    expect(snap.data.efficiencyTools.quickNotes).toHaveLength(1)
    expect(snap.data.efficiencyTools.todoItems).toHaveLength(1)
    expect(snap.data.efficiencyTools.favoriteTools).toEqual(['builtin-notes'])

    await store.importBackupData({
      data: {
        sessions: [],
        messagesBySession: {},
        efficiencyTools: {
          quickNotes: [{ id: 'n1', title: 'dup' }, { id: 'n2', title: '备忘2', content: 'B' }],
          todoItems: [{ id: 't2', text: '待办2', done: true }],
          favoriteTools: ['builtin-notes', 'builtin-todo-report']
        }
      }
    })

    const mergedNotes = JSON.parse(globalThis.localStorage.getItem('nvv_quick_notes_v1'))
    const mergedTodos = JSON.parse(globalThis.localStorage.getItem('nvv_todo_items_v1'))
    const mergedFavs = JSON.parse(globalThis.localStorage.getItem('nvv_favorite_tools_v1'))
    expect(mergedNotes.map((n) => n.id)).toEqual(['n1', 'n2'])
    expect(mergedTodos.map((t) => t.id)).toEqual(['t1', 't2'])
    expect(mergedFavs).toEqual(['builtin-notes', 'builtin-todo-report'])

    delete globalThis.localStorage
  })
})

describe('IpmsgCompatEngine _downloadIpmsgFile', () => {
  it('finalizes incoming file immediately when expected fileSize is received without waiting for TCP EOF', async () => {
    const net = await import('node:net')
    const fs = await import('node:fs')
    const os = await import('node:os')
    const path = await import('node:path')
    const { IpmsgCompatEngine } = await import('../electron/ipmsgCompat.cjs')

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nvv-ipmsg-dl-'))
    const payload = Buffer.from('hello-feiq-file-content-1234567890')
    let serverSocketRef = null

    const server = net.createServer((socket) => {
      serverSocketRef = socket
      socket.once('data', () => {
        // 模拟飞秋：发送完文件字节后保持 TCP 连接不主动关闭（不发 FIN）
        socket.write(payload)
      })
    })

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address()

    try {
      const received = []
      const engine = new IpmsgCompatEngine()
      engine.selfUser = { id: 'u-self', name: 'Me' }
      engine.config = { ...engine.config, enabled: true, port, autoAcceptFiles: true, autoSaveDir: tmpDir }

      const startedAt = Date.now()
      const msgPromise = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Timed out waiting for onIncomingMessage')), 1000)
        engine.onIncomingMessage = (msg) => {
          received.push(msg)
          clearTimeout(timer)
          resolve(msg)
        }
      })

      engine._downloadIpmsgFile(
        '127.0.0.1',
        1001,
        { fileId: 1, fileName: 'report.txt', fileSize: payload.length },
        'ipmsg-127.0.0.1',
        'FeiQUser',
        'dm-ipmsg-127.0.0.1'
      )

      const msg = await msgPromise
      expect(Date.now() - startedAt).toBeLessThan(1000)
      expect(received).toHaveLength(1)
      expect(msg.fileName).toBe('report.txt')
      expect(msg.fileSize).toBe(payload.length)
      expect(fs.readFileSync(msg.savedLocalPath)).toEqual(payload)
    } finally {
      try { serverSocketRef?.destroy() } catch {}
      await new Promise((resolve) => server.close(resolve))
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })
})

describe('Version changelogs & log export utilities', () => {
  it('matches the highest changelog version <= installed version (e.g. 1.2.2 -> 1.2.0)', async () => {
    const {
      compareSemver,
      matchChangelogForVersion,
      getBuiltinChangelogEntries,
      getChangelogForVersion
    } = await import('../src/utils/changelog.js')

    expect(compareSemver('1.2.9', '1.2.8')).toBe(1)
    expect(compareSemver('v1.2.0', '1.2.0')).toBe(0)
    expect(compareSemver('1.1.18', '1.2.0')).toBe(-1)

    const entries = getBuiltinChangelogEntries()
    expect(entries.map((e) => e.version)).toEqual([
      '1.3.0',
      '1.2.9',
      '1.2.8',
      '1.2.0',
      '1.1.18',
      '1.1.11',
      '1.0.24',
      '1.0.22'
    ])

    expect(getChangelogForVersion('1.2.2')?.version).toBe('1.2.0')
    expect(getChangelogForVersion('1.2.9')?.version).toBe('1.2.9')
    expect(getChangelogForVersion('1.1.15')?.version).toBe('1.1.11')
    expect(getChangelogForVersion('1.0.22')?.version).toBe('1.0.22')
    expect(matchChangelogForVersion(entries, '1.0.0')).toBeNull()
  })

  it('filters log files by date range and exports a valid zip archive', async () => {
    const fs = await import('node:fs')
    const os = await import('node:os')
    const path = await import('node:path')
    const { appLogger } = await import('../electron/logger.cjs')

    const tmpLogs = fs.mkdtempSync(path.join(os.tmpdir(), 'nvv-logs-'))
    const origDir = appLogger.logsDir
    try {
      appLogger.logsDir = tmpLogs
      fs.writeFileSync(path.join(tmpLogs, '2026-12-10.log'), '[INFO] day1\n')
      fs.writeFileSync(path.join(tmpLogs, '2026-12-15.log'), '[WARN] day2\n')
      fs.writeFileSync(path.join(tmpLogs, '2026-12-23.log'), '[ERROR] day3\n')

      const summary = appLogger.getSummary()
      expect(summary.fileCount).toBe(3)
      expect(summary.minDate).toBe('2026-12-10')
      expect(summary.maxDate).toBe('2026-12-23')

      const zipOut = path.join(tmpLogs, 'export.zip')
      const res = appLogger.exportZip({
        startDate: '2026-12-12',
        endDate: '2026-12-23',
        destPath: zipOut,
        envInfo: { appName: 'nvv-link', version: '1.2.9' }
      })
      expect(res.ok).toBe(true)
      expect(res.fileCount).toBe(2)

      const zipBuf = fs.readFileSync(zipOut)
      // Standard PK\x03\x04 local file header signature
      expect(zipBuf.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
      expect(zipBuf.includes(Buffer.from('env-info.txt'))).toBe(true)
      expect(zipBuf.includes(Buffer.from('2026-12-15.log'))).toBe(true)
      expect(zipBuf.includes(Buffer.from('2026-12-23.log'))).toBe(true)
      expect(zipBuf.includes(Buffer.from('2026-12-10.log'))).toBe(false)
    } finally {
      appLogger.logsDir = origDir
      fs.rmSync(tmpLogs, { recursive: true, force: true })
    }
  })

  it('silently recalls nudge messages only within 5 seconds without leaving a recall notice', async () => {
    vi.resetModules()
    const { useImStore } = await import('../src/stores/useImStore.js')
    const store = useImStore()
    const sid = 'dm-nudge-test'
    store.state.mode = 'lan'
    store.state.currentUser.id = 'u-me'
    store.state.currentUser.name = 'Me'
    store.state.sessions.push({
      id: sid,
      type: 'dm',
      name: 'Peer',
      memberIds: ['u-me', 'u-peer'],
      updatedAt: Date.now()
    })
    const sentEvents = []
    globalThis.window = {
      electronAPI: {
        sendLanEvent: (members, payload) => sentEvents.push({ members, payload })
      }
    }

    try {
      const now = Date.now()
      store.state.messagesBySession[sid] = [
        {
          id: 'nudge-fresh',
          sessionId: sid,
          senderId: 'u-me',
          msgType: 'system',
          content: 'Me 拍了拍 “Peer”',
          timestamp: now - 2000
        },
        {
          id: 'nudge-old',
          sessionId: sid,
          senderId: 'u-me',
          msgType: 'system',
          content: 'Me 拍了拍 “Peer”',
          timestamp: now - 7000
        }
      ]

      expect(store.silentRecallNudge(sid, 'nudge-fresh')).toBe(true)
      expect(store.state.messagesBySession[sid].some((m) => m.id === 'nudge-fresh')).toBe(false)
      expect(sentEvents).toHaveLength(1)
      expect(sentEvents[0].payload.type).toBe('message:silent_delete')
      expect(sentEvents[0].payload.data.messageId).toBe('nudge-fresh')

      expect(store.silentRecallNudge(sid, 'nudge-old')).toBe(false)
      expect(store.state.messagesBySession[sid].some((m) => m.id === 'nudge-old')).toBe(true)
    } finally {
      delete globalThis.window
    }
  })
})
