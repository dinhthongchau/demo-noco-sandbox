# I. General Introduction
Currently, I am demonstrating a system that automatically analyzes and visualizes data from NocoDB using AI. The system uses the E2B Code Interpreter as a secure sandbox environment to run Python code. This is one of the five main features E2B is commonly used for—specifically, data analysis and visualization with AI.


## II. Technologies Used
The system combines several key technologies:
- E2B Sandbox
- NocoDB
- OpenAI API (model: GPT-4o)
- Python (pandas for data processing, matplotlib/seaborn for charting)

## III. Overall Workflow
```
User request: "Statistical analysis of which company has the most contacts"
         ↓
GPT-4o generates Python code based on the request and database schema
         ↓
E2B Sandbox runs the code in a secure Python environment
         ↓
Code calls the NocoDB API to fetch data
         ↓
pandas processes data + matplotlib draws chart
         ↓
Saves PNG/CSV/JSON files in the sandbox
         ↓
Downloads the files to the local machine (output/ directory)
         ↓
Completion - User immediately receives the chart and report
```

## IV. Operational Process
First, the system initializes an E2B sandbox (an isolated Python environment) and creates an output directory to store results. NocoDB connection information (URL, API token, table ID) is loaded from the .env file. The system performs two actions:

- Reads the `openapi.json` file to understand the NocoDB API structure (only extracting necessary endpoints, not sending the full spec to save LLM tokens—reducing prompt size by ~90%).
- Calls the NocoDB API to fetch the table schema (which columns exist, what data types they are).

Inside the sandbox, the system automatically installs required libraries:

- `requests` - to call the API for data
- `pandas` - for data processing and analysis
- `matplotlib`, `seaborn` - for charting

Next is the code generation step. The system sends to GPT-4o:

- The user's request (e.g., "Analyze which company has the most contacts, and output a beautiful chart")
- NocoDB connection information
- Data table schema
- API structure

The LLM automatically generates complete Python code that can run immediately without modification. The user only commands what needs to be done; the AI handles the rest.

The code is cleaned (removing markdown characters if present) and run in the sandbox. This code will:

- Call the NocoDB API to fetch data
- Use pandas for analysis and aggregation
- Draw a chart using matplotlib/seaborn
- Save results as PNG, CSV, or JSON files

After the code finishes execution, the system scans the sandbox directory and downloads all result files to the local output directory. The system handles image (binary) and text files separately to ensure correct download.

Finally, the sandbox is terminated to save resources.

After execution, the user will find the following in the output directory:

- `chart.png`: Visualization chart
- `data.csv`: Processed data (if the code generated this file)
- `results.json`: Analysis results in JSON format (if available)

## V. Comparison with Traditional Methods
*(To be completed)*

## VI. Limitations, Future Development Directions

- Cannot connect to external PostgreSQL (requires Business Plan ($24/editor/month)).
- Alternative approach: export data from NocoDB to JSON, then import into PostgreSQL for manipulation. However, this has drawbacks: manual export/import and non-realtime data.
- Other approach: use MCP to interact with the database via Cursor, ClaudeCode (more limitations than code generation).
- Can add more file handling to process analysis via local file upload or save the generated analysis code (for reuse with newly updated data later).

## VII. Conclusion
This system combines the power of the LLM API, a secure sandbox (E2B), and a flexible database (NocoDB) to create an automated data analysis tool. This solution is particularly suitable for teams that need quick data analysis, routine report generation, or insight discovery from a database without spending time writing manual code.

## VIII. References
- GPT-4o Code Interpreter in JS/TS: https://github.com/e2b-dev/e2b-cookbook/tree/main/examples/gpt-4o-js
- NocoDB and e2b Docs


