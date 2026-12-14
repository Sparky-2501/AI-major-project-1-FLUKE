# Fine-tuning kit (optional)

Fluke already learns from your notes through retrieval, with no training. Fine-tuning is a
second, optional step that teaches a small model the *style and format* of good questions.
It does not add facts from your notes; retrieval does that.

## When it is worth doing
- You have approved **at least 100 to 200** questions in the admin page (Review questions, Approve).
- You want a small hosted model to write questions closer to your standard.

If you have fewer, skip this. A model trained on a few dozen examples mostly memorises them.

## Steps
1. Admin page, Review questions, **Export approved**. You get `fluke-approved.jsonl`.
2. Open a free GPU notebook (Google Colab with a T4 works for a 1.5B model) and upload this folder and the file.
3. `pip install -r requirements.txt`
4. `python finetune_lora.py --data fluke-approved.jsonl`
5. **Compare before switching.** Ask the base model and the tuned model for the same 20 questions from `eval.jsonl`'s
   prompts. Approve the tuned one only if a human reads its questions and finds fewer wrong answers.
6. To use it with Ollama, merge the adapter into the base model, convert to GGUF with llama.cpp's conversion
   script, and `ollama create` it. To use it hosted, push the merged model to the Hugging Face Hub. Follow the
   current docs of those tools for the exact commands.

## Cautions
- The training data is derived from your paid notes (rewritten in new words, with copies rejected). Check the
  notes' licence before publishing a model trained on them. Keep the adapter private if unsure.
- Review every question yourself before approving it. Training on wrong questions teaches wrong questions.
