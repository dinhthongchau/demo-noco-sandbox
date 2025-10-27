# NocoDB AI Agent với E2B Sandbox

🤖 **AI Agent tự động viết code** để tương tác với NocoDB dựa trên yêu cầu bằng ngôn ngữ tự nhiên!

## ⭐ Key Features

1. **🧠 Smart Clarification** - AI tự hỏi lại nếu yêu cầu chưa rõ
2. **📖 Auto Schema Discovery** - Tự động fetch table structure từ NocoDB
3. **💰 Token Optimization** - Chỉ extract endpoints cần thiết (tiết kiệm 99% tokens)
4. **📦 Smart Package Manager** - AI tự detect & install packages (faker, openpyxl...)
5. **🏖️ E2B Sandbox** - Execute Python code an toàn trong isolated environment
6. **📥 Auto Download** - Tự động lưu files vào `output/` folder

## 🚀 Setup

### 1. Cài đặt dependencies

```bash
npm install ai @ai-sdk/openai @e2b/code-interpreter dotenv
```

### 2. Tạo file `.env`

```bash
# E2B API Key (lấy từ https://e2b.dev)
E2B_API_KEY=your_e2b_api_key

# NocoDB Configuration
NOCODB_BASE_URL=https://app.nocodb.com
NOCODB_BASE_ID=pltc5lds3d432bn
NOCODB_TABLE_ID=mi4sxt5uudo9gfp
NOCODB_API_TOKEN=your_nocodb_api_token
```

### 3. Lấy API Keys

**E2B API Key:**
- Đăng ký tại: https://e2b.dev
- Vào Dashboard → API Keys
- Tạo key mới và copy

**NocoDB API Token:**
- Đăng nhập https://app.nocodb.com
- Account Settings → API Tokens
- Tạo token mới hoặc copy token có sẵn

## 🏃 Chạy script

```bash
npm run noco
# hoặc
npx tsx noco.ts
```

Sau đó nhập yêu cầu của bạn bằng ngôn ngữ tự nhiên!

## 💬 Smart Clarification Examples

### Request rõ ràng → Execute ngay
```
👤 Liệt kê tất cả contacts
✅ Yêu cầu rõ ràng: Lấy tất cả contacts
→ Generates & executes code
```

### Request chưa rõ → AI hỏi lại
```
👤 Xóa contact
🤖 Bạn muốn xóa contact nào? Cần biết tên hoặc ID
👤 Nguyễn Văn A
✅ Đã nhận thông tin!
→ Finds and deletes
```

### Complex requests
```
✅ "Phân tích contacts theo email domain, vẽ chart, tạo report"
✅ "Tạo 100 contacts random với faker"
✅ "Đếm số người theo công ty và vẽ biểu đồ đẹp"
✅ "Tìm contacts thiếu thông tin và tạo báo cáo"
```

## 📊 Output

AI tự động tạo files và lưu vào `output/` folder:
- **CSV** - Data exports, statistics tables
- **JSON** - Structured data, API responses
- **PNG/JPG** - Charts, visualizations, graphs
- **TXT** - Reports, summaries, analysis
- **XLSX** - Excel files with multiple sheets (nếu dùng openpyxl)

All files saved to: `n2b_test/output/`

## 🔍 Complete Flow

```
User Input → AI Clarification (if needed) 
    ↓
Extract OpenAPI endpoints (local, 99% token saving)
    ↓
Fetch table schema from NocoDB (auto-discover fields)
    ↓
Create E2B Sandbox
    ↓
Install base packages (requests, pandas, matplotlib, seaborn)
    ↓
GPT-4 generate Python code
    ├─ Auto detect needed packages (faker, openpyxl...)
    ├─ Install additional packages
    └─ Write complete solution
    ↓
Execute in sandbox
    ↓
Auto detect & download files → output/
    ↓
Done! ✅
```

## 💻 Console Output Example

```
🚀 NocoDB AI Agent với E2B Sandbox

💡 Ví dụ yêu cầu:
   - "Liệt kê tất cả contacts và lưu thành CSV"
   - "Tìm contacts có email gmail và tạo báo cáo"
   - "Đếm số người theo công ty và vẽ biểu đồ"
   - "Export contacts làm ở Tech Solutions thành JSON"

👤 Bạn muốn làm gì với NocoDB contacts? Liệt kê tất cả contacts và lưu CSV

🤖 AI đang phân tích yêu cầu và viết code...

✅ Sandbox created

📦 Installing packages...
✅ Packages installed

🧠 Generating code with AI...

📝 Generated Code:
────────────────────────────────────────────────────────────
import requests
import pandas as pd

NOCODB_URL = "https://app.nocodb.com"
API_TOKEN = "..."
TABLE_ID = "mi4sxt5uudo9gfp"

url = f"{NOCODB_URL}/api/v2/tables/{TABLE_ID}/records"
headers = {'xc-token': API_TOKEN, 'Content-Type': 'application/json'}

response = requests.get(url, headers=headers)
data = response.json()
contacts = data.get('list', [])

df = pd.DataFrame(contacts)
df.to_csv('contacts.csv', index=False, encoding='utf-8-sig')

print(f"✅ Exported {len(contacts)} contacts to contacts.csv")
────────────────────────────────────────────────────────────

▶️  Executing code in sandbox...

📄 Output:
✅ Exported 9 contacts to contacts.csv

💾 Checking for generated files...

📁 Found 1 file(s):

   📄 contacts.csv
      ✅ Downloaded to: /path/to/output_contacts.csv

✅ Sandbox closed

🎉 Done! Check output_* files in the current directory.
```

## 🛠️ Cách hoạt động

### 1. User nhập yêu cầu
```typescript
const userRequest = await askQuestion('👤 Bạn muốn làm gì với NocoDB contacts? ')
```

### 2. AI generate Python code
```typescript
const { text: generatedCode } = await generateText({
    model: openai('gpt-4o'),
    system: systemPrompt,  // Chứa NocoDB API docs & instructions
    prompt: `User request: "${userRequest}"`
})
```

AI sẽ tự động:
- Hiểu yêu cầu của user
- Chọn API endpoint phù hợp
- Viết code xử lý data
- Tạo output files

### 3. Execute code trong Sandbox
```typescript
const { text, results, logs, error } = await sandbox.runCode(generatedCode)
```

### 4. Auto download all files
```typescript
const files = await sandbox.files.list('/')
for (const file of files) {
    const content = await sandbox.files.read(file.name)
    fs.writeFileSync(`output_${file.name}`, content)
}
```

## 🎯 Use Cases

### 1. Data Export
```
"Export tất cả contacts thành CSV và JSON"
```

### 2. Filtering & Search
```
"Tìm tất cả contacts có email gmail"
"Lấy danh sách người làm ở công ty Google"
```

### 3. Analytics & Visualization
```
"Đếm số người theo từng công ty và vẽ biểu đồ"
"Tạo pie chart phân bố contacts theo domain email"
```

### 4. Reports
```
"Tạo summary report của tất cả contacts"
"Show top 10 công ty có nhiều contacts nhất"
```

### 5. Data Transformation
```
"Convert contacts thành format vCard"
"Tạo mailing list từ contacts có email"
```

## 🚀 Advanced Examples

### Example 1: Email Domain Analysis
```
Request: "Phân tích contacts theo email domain và vẽ chart"

AI sẽ tự động:
1. Fetch all contacts
2. Extract email domains
3. Count by domain
4. Create bar chart
5. Save as PNG
```

### Example 2: Company Statistics
```
Request: "Tạo bảng thống kê số contacts theo công ty"

AI sẽ tự động:
1. Group contacts by company
2. Count each group
3. Sort by count
4. Save as CSV with statistics
```

### Example 3: Recent Contacts
```
Request: "Lấy 10 contacts được tạo gần nhất"

AI sẽ tự động:
1. Sort by Created At descending
2. Take top 10
3. Format nicely
4. Save as JSON
```

### Example 4: Data Quality Check
```
Request: "Kiểm tra contacts nào thiếu email hoặc phone"

AI sẽ tự động:
1. Filter contacts with empty fields
2. Create report
3. List incomplete contacts
4. Save summary
```

## 💡 Key Advantages

| Feature | Traditional | AI Agent |
|---------|-------------|----------|
| **Clarification** | ❌ Must know exact params | ✅ AI asks if unclear |
| **Schema** | ❌ Hardcoded fields | ✅ Auto-discover from NocoDB |
| **Packages** | ❌ Manual install | ✅ AI auto-installs what's needed |
| **Token Cost** | ❌ 25K tokens | ✅ 200 tokens (99% saving) |
| **Code Writing** | ❌ Manual for each task | ✅ AI generates on demand |
| **Flexibility** | ❌ Fixed functions | ✅ Understands natural language |

### Cost Optimization
- OpenAPI parsing: **25,000 → 200 tokens** (99% ⬇️)
- Per request: **$0.25 → $0.002** (99% ⬇️)
- Schema: **Hardcode → Auto-fetch** (Dynamic ✨)

## ⚠️ Important Notes

- ✅ **Smart Clarification**: AI tự hỏi lại nếu request unclear
- ✅ **Auto Schema**: Fetch table structure from NocoDB automatically  
- ✅ **Token Optimized**: Only 200 tokens vs 25K (99% saving)
- ✅ **Smart Packages**: AI auto-installs faker, openpyxl, plotly as needed
- ⚠️ **E2B Limits**: 5-10 min runtime per sandbox, daily limits on free tier
- ⚠️ **Cost**: OpenAI API charges apply (~$0.002 per request)
- 📁 **Output**: All files saved to `output/` folder automatically

## 🐛 Troubleshooting

### Error: E2B_API_KEY not found
```bash
# Kiểm tra .env file có E2B_API_KEY
cat .env | grep E2B_API_KEY
```

### Error: NOCODB_API_TOKEN not found
```bash
# Verify token từ NocoDB settings
# Copy chính xác token, không có khoảng trắng
```

### Error: Failed to fetch contacts
```bash
# Kiểm tra:
# 1. API token còn valid không
# 2. Table ID đúng không
# 3. NocoDB instance có accessible không
```

### Files not downloaded
```bash
# Check sandbox có tạo files không
# Xem logs để verify
# Có thể files bị lỗi encoding
```

## 📚 Resources

- [E2B Documentation](https://e2b.dev/docs)
- [NocoDB API Docs](https://docs.nocodb.com/)
- [Pandas Documentation](https://pandas.pydata.org/)

## 🎉 Next Steps

1. ✅ Export contacts thành CSV/JSON
2. ⏳ Thêm Excel export
3. ⏳ Tạo PDF reports
4. ⏳ Email automation với contacts
5. ⏳ Scheduled exports với cron

Enjoy! 🚀

