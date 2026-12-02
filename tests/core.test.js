import { describe, it, expect } from 'vitest'
import zlib from 'zlib'
import { formatSessionTime, formatMessageTime, shouldShowTimestamp, formatFileSize } from '../src/utils/time'
import { getAvatarColor, getShortName } from '../src/utils/avatar'
import { createMockState } from '../src/services/mockData'
import { buildArArchive, buildTarGz } from '../scripts/build-deb.mjs'
import { isIpInCidr, isIpInSubnets } from '../electron/lanP2p.cjs'
import { parseIpmsgPacket, buildIpmsgPacket } from '../electron/ipmsgCompat.cjs'
import { sanitizeFilename, resolveSafeChildPath } from '../electron/pathSecurity.cjs'
import { useImStore } from '../src/stores/useImStore'
import { AVATAR_PRESETS, resolveAvatarUrl } from '../src/utils/avatarPresets'
import { compareVersions, isVersionOlderThan } from '../src/utils/version'
import { splitTextWithColorEmojis } from '../src/utils/colorEmojis'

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
  it('provides 30 unique preset avatars and updates profile avatar', () => {
    expect(AVATAR_PRESETS.length).toBe(30)
    const ids = new Set(AVATAR_PRESETS.map((a) => a.id))
    expect(ids.size).toBe(30)
    expect(resolveAvatarUrl('preset-01')).toContain('data:image/svg+xml')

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
})
