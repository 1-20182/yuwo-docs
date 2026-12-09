import { defineConfig } from 'vitepress'

const repo = 'https://github.com/1-20182/yuwo-docs'

export default defineConfig({
  base: '/yuwo-docs/',
  lang: 'zh-CN',
  title: '鱼窝文档',
  description: '鱼窝官方文档：安装、多端配对、记忆与插件开发。',
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/yuwo-docs/favicon-32.png' }],
    ['link', { rel: 'apple-touch-icon', sizes: '64x64', href: '/yuwo-docs/favicon.png' }],
    ['meta', { name: 'theme-color', content: '#0E6E63' }],
  ],
  themeConfig: {
    logo: '/logo.png',
    siteTitle: '鱼窝文档',
    nav: [
      { text: '指南', link: '/guide/install', activeMatch: '^/guide/' },
      { text: '功能', link: '/features/companion', activeMatch: '^/features/' },
      { text: '开发', link: '/dev/plugin-quickstart', activeMatch: '^/dev/' },
      { text: '参考', link: '/reference/faq', activeMatch: '^/reference/' },
    ],
    sidebar: {
      '/guide/': [
        {
          text: '上手',
          items: [
            { text: '安装', link: '/guide/install' },
            { text: '第一次聊天', link: '/guide/first-chat' },
          ],
        },
        {
          text: '连起来',
          items: [
            { text: '多端配对', link: '/guide/pairing' },
            { text: '多端同步', link: '/guide/sync' },
          ],
        },
        {
          text: '消息与内容',
          items: [
            { text: '语音', link: '/guide/voice' },
            { text: '图片 / 文件 / 链接', link: '/guide/media' },
          ],
        },
      ],
      '/features/': [
        {
          text: '功能',
          items: [
            { text: 'AI 伙伴与人设', link: '/features/companion' },
            { text: '记忆与记忆星图', link: '/features/memory' },
            { text: '畅聊火花', link: '/features/spark' },
            { text: 'QQ 式群聊', link: '/features/groups' },
            { text: '插件系统', link: '/features/plugins' },
            { text: '服务器门户与市场', link: '/features/portal' },
            { text: '模型接入', link: '/features/models' },
            { text: '好友与圈子', link: '/features/circles' },
          ],
        },
      ],
      '/dev/': [
        {
          text: '插件开发',
          items: [
            { text: '插件快速上手', link: '/dev/plugin-quickstart' },
            { text: '能力清单', link: '/dev/plugin-api' },
            { text: '界面挂载与渲染', link: '/dev/plugin-ui' },
          ],
        },
        {
          text: '底层',
          items: [
            { text: '同步与中继协议', link: '/dev/protocol' },
            { text: '从源码构建', link: '/dev/build' },
          ],
        },
      ],
      '/reference/': [
        {
          text: '参考',
          items: [
            { text: '常见问题', link: '/reference/faq' },
            { text: '功能现状表', link: '/reference/status' },
            { text: '更新日志', link: '/reference/changelog' },
          ],
        },
      ],
    },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '搜索文档',
            buttonAriaLabel: '搜索文档',
          },
          modal: {
            noResultsText: '没有找到相关内容',
            resetButtonTitle: '清除查询',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭',
            },
          },
        },
      },
    },
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    lastUpdated: {
      text: '最后更新',
      formatOptions: { dateStyle: 'medium', timeStyle: 'short' },
    },
    socialLinks: [{ icon: 'github', link: repo }],
    editLink: undefined,
    footer: {
      message: '鱼窝仍在活跃开发中，文档随代码更新。',
      copyright: '私有项目，未经授权请勿分发。',
    },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色',
    darkModeSwitchTitle: '切换到深色',
    externalLinkIcon: true,
  },
  markdown: {
    lineNumbers: true,
    config(md) {
      // 宽表在窄屏横向滚动，不撑破页面
      md.renderer.rules.table_open = () => '<div class="table-wrap"><table>'
      md.renderer.rules.table_close = () => '</table></div>'
    },
  },
})
