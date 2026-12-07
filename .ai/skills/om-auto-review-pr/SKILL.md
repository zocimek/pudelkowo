# Pudełkowo extension to om-auto-review-pr

For code and spec reviews, inherited feedback, autofix and re-review, apply the repository’s [review disposition policy](../../../CODE_REVIEW.md#review-findings-and-re-review) in place of generic finding-disposition defaults.

On an eligible autofix run, process accepted in-PR fixes even when the initial verdict permits approval. Revalidate and review the resulting head before recording its final verdict. On a read-only run, report those fixes to the author.
