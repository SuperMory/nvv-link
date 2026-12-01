/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{vue,js,ts,jsx,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        wecom: {
          rail: '#DFE6EE',
          railHover: '#D2DCE8',
          railActive: '#C9D8E8',
          railIcon: '#5C6B7F',
          railBlue: '#2B7CD3',
          listBg: '#F5F6F7',
          listHover: '#EAEBEE',
          searchBg: '#EAEBEE',
          selected: '#2F7CF6',
          chatBg: '#F5F6F7',
          border: '#E5E6EB',
          peerBubble: '#EBECEE',
          selfBubble: '#C5E1FF',
          textMain: '#1F2329',
          textSub: '#8F959E',
          textMuted: '#BBBFC4',
          danger: '#FA5151'
        }
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"PingFang SC"',
          '"Microsoft YaHei"',
          '"Noto Sans CJK SC"',
          '"WenQuanYi Micro Hei"',
          'sans-serif'
        ]
      }
    }
  },
  plugins: []
}
