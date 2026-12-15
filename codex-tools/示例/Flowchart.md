# Mermaid 流程图

```mermaid
flowchart TB
    A[整理资料] --> B[撰写初稿]
    subgraph review[评审]
        B --> C[内容校对]:::green
        B --> D[图表检查]:::yellow
    end
    C --> E[定稿]:::purple
    D --> E
    D -.-> F[修订]:::red
    F -.-> B
```

默认节点为蓝色。自定义配色使用 `:::green`、`:::yellow`、`:::purple` 和 `:::red`。
