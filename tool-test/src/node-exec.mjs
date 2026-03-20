import { spawn } from 'child_process'

// const command = 'ls -la'
const command = 'echo. & echo. | pnpm create vite react-todo-app --template react-ts'
const cwd = process.cwd()

// 解析命令和参数
const [cmd, ...args] = command.split(' ')

const child = spawn(cmd, args, { 
  cwd, 
  stdio: 'inherit', // 实时输出到控制台
  shell: true 
})

let errorMessage = ''

child.on('error', (error) => {
  errorMessage = error.message
})

child.on('close', (code) => {
  if (code === 0) {
    process.exit(0)
  } else {
    if (errorMessage) {
      console.error(`错误：${errorMessage}`)
    }
    process.exit(code || 1)
  }
})