import 'dotenv/config' // 引入这个模块后，不需要再写 dotenv.config()
import { ChatOpenAI } from '@langchain/openai'
import { tool } from '@langchain/core/tools'
import {
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages'
import { z } from 'zod'
import fs from 'fs'

const model = new ChatOpenAI({
  modelName: process.env.MODEL_NAME,
  apiKey: process.env.OPENAI_API_KEY,
  temperature: 0, // ai的创造性，设置为 0，让它严格按照指令来做事情，不要自己发挥
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL,
  },
})

const readFileTool = tool(
  ({ filePath }) => {
    const content = fs.readFileSync(filePath, 'utf8')
    console.log(
      `[工具调用] read_file("${filePath}") - 成功读取 ${content.length} 字节`,
    )
    return `文件内容：\n${content}`
  },
  {
    name: 'read_file',
    description:
      '用此工具来读取文件内容。当用户要求读取文件、查看代码、分析文件内容时，调用此工具。输入文件路径（可以是相对路径或绝对路径）。',
    // 使用zod包来描述 { filePath: 'xxx' }
    schema: z.object({
      filePath: z.string().describe('要读取的文件路径'),
    }),
  },
)

const tools = [readFileTool]

const modelWithTools = model.bindTools(tools)

/* 
  SystemMessage：设置 AI 是谁。可以干什么，有什么能力，以及一些回答、行为的规范等；
  HumanMessage：用户输入的内容；
  ToolMessage：调用工具返回的内容；
  AIMessage：AI 的回答。
*/
const messages = [
  new SystemMessage(`
    你是一个代码助手，可以使用工具读取文件并解释代码。
      工作流程：
      1. 用户要求读取文件时，立即调用 read_file 工具
      2. 等待工具返回文件内容
      3. 基于文件内容进行分析和解释
      可用工具：
      - read_file: 读取文件内容（使用此工具来获取文件内容）
  `),
  new HumanMessage('请读取 src/tool-file-read.mjs 文件内容并解释代码'),
]

let response = await modelWithTools.invoke(messages)

messages.push(response)

while (response.tool_calls && response.tool_calls.length > 0) {
  console.log(`\n[检测到 ${response.tool_calls.length} 个工具调用]`)

  // 执行所有工具调用
  const toolResults = await Promise.all(
    response.tool_calls.map(async (toolCall) => {
      const tool = tools.find((t) => t.name === toolCall.name)
      if (!tool) return `错误：找不到工具${toolCall.name}`
      console.log(
        `[执行工具] ${toolCall.name}(${JSON.stringify(toolCall.args)})`,
      )

      try {
        const result = await tool.invoke(toolCall.args)
        return result
      } catch (e) {
        return `错误：${e.message}`
      }
    }),
  )

  // 讲工具结果添加到消息历史
  response.tool_calls.forEach((toolCall, index) => {
    messages.push(
      new ToolMessage({
        content: toolResults[index],
        tool_call_id: toolCall.id,
      }),
    )
  })

  // 再次调用模型，传入工具结果
  response = await modelWithTools.invoke(messages)
}

console.log('/n[最终回复]');
console.log(response.content)
