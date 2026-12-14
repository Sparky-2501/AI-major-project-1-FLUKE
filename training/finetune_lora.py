"""
Optional: fine-tune a small open model on the questions you approved in the admin page.

Not tested inside the build environment (it needs a GPU). Library versions change often,
so if an argument name is rejected, check the current TRL and PEFT documentation.

    python finetune_lora.py --data fluke-approved.jsonl --out fluke-questions-lora
"""
import argparse
import json
import random

from datasets import Dataset
from peft import LoraConfig
from trl import SFTConfig, SFTTrainer

parser = argparse.ArgumentParser()
parser.add_argument("--data", required=True, help="JSONL exported from the admin page")
parser.add_argument("--base", default="Qwen/Qwen2.5-1.5B-Instruct")
parser.add_argument("--out", default="fluke-questions-lora")
parser.add_argument("--epochs", type=int, default=3)
args = parser.parse_args()

rows = [json.loads(line) for line in open(args.data, encoding="utf-8") if line.strip()]
if len(rows) < 100:
    print(f"Only {len(rows)} examples. Below about 100 the model will mostly memorise them. Approve more first.")

random.Random(7).shuffle(rows)
cut = max(1, int(len(rows) * 0.9))
Dataset.from_list(rows[:cut]).to_json("train.jsonl")
Dataset.from_list(rows[cut:]).to_json("eval.jsonl")  # held back: compare against the base model with these

trainer = SFTTrainer(
    model=args.base,
    train_dataset=Dataset.from_list(rows[:cut]),
    eval_dataset=Dataset.from_list(rows[cut:]) if rows[cut:] else None,
    args=SFTConfig(
        output_dir=args.out,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=2,
        gradient_accumulation_steps=4,
        learning_rate=2e-4,
        logging_steps=10,
        report_to="none",
    ),
    peft_config=LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, target_modules="all-linear", task_type="CAUSAL_LM"),
)
trainer.train()
trainer.save_model(args.out)
print(f"Saved the LoRA adapter to {args.out}")
