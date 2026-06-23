import os
import re

directory = r'd:\actual_product\cafepro-nepal\frontend\components\landing'

for filename in os.listdir(directory):
    if filename.endswith('.tsx'):
        filepath = os.path.join(directory, filename)
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()

        # Fix broken pure/ with trailing space or quotes
        content = re.sub(r'text-pure/([ "\'\n])', r'text-pure/50\1', content)
        content = re.sub(r'bg-pure/([ "\'\n])', r'bg-pure/10\1', content)
        content = re.sub(r'border-pure/([ "\'\n])', r'border-pure/10\1', content)
        content = re.sub(r'shadow-pure/([ "\'\n])', r'shadow-pure/10\1', content)

        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)

print('Repair complete.')
