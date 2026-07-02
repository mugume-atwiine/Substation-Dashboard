import matplotlib.pyplot as plt

color_spaces = ['RGB', 'HSV', 'YCbCr', 'Lab']
accuracy = [10, 90, 70, 80]

plt.figure(figsize=(8,5))
bars = plt.bar(color_spaces, accuracy)

plt.ylabel('Detection Accuracy (%)')
plt.xlabel('Color Space')
plt.title('Thermal Hotspot Detection Performance')
plt.ylim(0,100)

for bar in bars:
    height = bar.get_height()
    plt.text(
        bar.get_x() + bar.get_width()/2,
        height + 2,
        f'{height:.0f}%',
        ha='center'
    )

plt.grid(axis='y', linestyle='--', alpha=0.5)
plt.show()