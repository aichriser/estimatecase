from decimal import Decimal

import streamlit as st

from estimator import BASE, estimate, load_example, match_bailian, match_demo, read_bid


st.set_page_config(page_title="标书成本估算", layout="wide")
st.title("标书成本估算")
st.caption("高校电子签章 · 模拟功能库和历史工时 · 人工成本估算")

with st.sidebar:
    mode = st.radio("匹配方式", ["本地演示", "阿里云百炼"])
    rate = st.number_input("综合人工成本（元/小时）", min_value=0.01, value=350.0, step=10.0)
    if mode == "阿里云百炼":
        consent = st.checkbox("我确认允许将提取的标书文字发送到百炼")
    else:
        consent = True

st.download_button("下载样例标书", (BASE / "sample_bid.txt").read_bytes(),
                   "sample_bid.txt", "text/plain", on_click="ignore")
uploaded = st.file_uploader("上传标书", type=["txt", "pdf"],
                            max_upload_size=5, help="UTF-8 TXT 或可选中文字的 PDF")
submitted = st.button("匹配并估算", type="primary", disabled=uploaded is None or not consent)

if submitted and uploaded is not None and consent:
    try:
        catalog, history = load_example()
        with st.spinner("正在提取和匹配标书需求…"):
            text = read_bid(uploaded.name, uploaded.getvalue())
            matcher = match_bailian if mode == "阿里云百炼" else match_demo
            result = estimate(matcher(text, catalog), catalog, history, Decimal(str(rate)))
    except ValueError as error:
        st.error(str(error))
    else:
        if result.priced:
            hours, cost = st.columns(2)
            hours.metric("已计入工时", f"{result.low_hours}–{result.high_hours} 小时")
            cost.metric("已计入人工成本", f"¥{result.low_cost:,.2f}–¥{result.high_cost:,.2f}")
            st.subheader("已计入功能")
            st.dataframe([{
                "功能编号": item.feature_id,
                "功能": catalog[item.feature_id]["name"],
                "标书原文": " / ".join(item.evidence),
                "历史样本数": item.sample_count,
                "工时下限": item.low_hours,
                "工时上限": item.high_hours,
            } for item in result.priced], hide_index=True)
        else:
            st.warning("暂无可计价功能，无法给出成本区间。")
        if result.unpriced:
            st.warning(f"{len(result.unpriced)} 条需求待核价，未计入上述区间。")
            st.dataframe([{
                "标书原文": item.evidence,
                "原因": "历史工时样本不足" if item.feature_id else "暂无目录匹配",
            } for item in result.unpriced], hide_index=True)
        st.caption("请对照标书复核遗漏和范围。区间仅含已匹配功能的人工成本。")
        with st.expander("查看提取的标书原文"):
            st.text(text)
