import 'dotenv/config'
import 'cheerio'
import { ChatOpenAI, OpenAIEmbeddings } from '@langchain/openai'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import { MemoryVectorStore } from '@langchain/classic/vectorstores/memory'
import { CheerioWebBaseLoader } from '@langchain/community/document_loaders/web/cheerio'

const model = new ChatOpenAI({
  modelName: process.env.MODEL_NAME,
  apiKey: process.env.OPENAI_API_KEY,
  temperature: 0,
  configuration: {
    basePath: process.env.OPENAI_BASE_PATH,
  },
})

const embeddings = new OpenAIEmbeddings({
  model: process.env.EMBEDDINGS_MODEL_NAME,
  apiKey: process.env.OPENAI_API_KEY,
  configuration: {
    basePath: process.env.OPENAI_BASE_PATH,
  },
})

const cheerioLoader = new CheerioWebBaseLoader(
  'https://juejin.cn/post/7233327509919547452',
  {
    selector: '.main-area p',
  },
)

const documents = await cheerioLoader.load()

console.assert(documents.length === 1)
console.log(`Total characters: ${documents[0].pageContent.length}`)

const textSplitter = new RecursiveCharacterTextSplitter({
  chunkSize: 500, // 每个分块的字符数
  chunkOverlap: 50, // 分块之间的重叠字符数
  separators: ['。', '！', '？'],
})

const splitDocuments = await textSplitter.splitDocuments(documents)

console.log(`文档分割完成，共 ${splitDocuments.length} 个分块\n`)

console.log('正在创建向量存储...')

const vectorStore = await MemoryVectorStore.fromDocuments(
  splitDocuments,
  embeddings,
)
console.log('向量存储创建完成\n')

// 找到2个做相关的文档，没有相似度，和 vectorStore.similaritySearchWithScore(question, 2) 功能重复
const retriever = vectorStore.asRetriever({ k: 2 })

const questions = ['作者对不结婚的态度是怎样的？']

// RAG 流程：对每个问题进行检索和回答
for (const question of questions) {
  console.log('='.repeat(80))
  console.log(`问题：${question}`)
  console.log('='.repeat(80))

  // 使用 retriever 检索最相关的文档
  const retrievedDocs = await retriever.invoke(question)

  // 使用 similaritySearchWithScore 获取相似度评分
  const scoredResults = await vectorStore.similaritySearchWithScore(question, 2)

  // 打印检索到的文档和相似度评分
  console.log('\n【检索到的文档及相似度评分】')

  retrievedDocs.forEach((doc, i) => {
    // 找到对应的评分
    const scoredResult = scoredResults.find(
      ([scoreDoc]) => doc.pageContent === scoreDoc.pageContent,
    )
    const score = scoredResult ? scoredResult[1] : null
    const similarity = score !== null ? (1 - score).toFixed(4) : 'N/A'
    console.log(`\n[文档 ${i + 1}] 相似度: ${similarity}`)
    console.log(`内容：${doc.pageContent}`);
    if (doc.metadata && Object.keys(doc.metadata).length > 0) {
      console.log(`元数据：${doc.metadata}`)
    }
  })

  // 构建 prompt
  const context = retrievedDocs.map((doc, i) => `[片段${i + 1}]\n${doc.pageContent}`).join('\n\n━━━━━\n\n')

  const prompt = `你是一个文章辅助阅读助手，根据文章内容来解答:
  文章内容：
  ${context}

  问题: ${question}

  你的回答:
  `
  console.log('\n【AI的回答】')
  const response = await model.invoke(prompt)
  console.log(response.content);
  console.log('\n');
}
