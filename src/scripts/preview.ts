export const setAssets = async (img?: string, audio?: string) => {
	const imgElement = document.getElementById(
		"asset-image",
	) as HTMLImageElement;
	const audioElement = document.getElementById(
		"asset-audio",
	) as HTMLAudioElement;

    if (imgElement && img) {
        imgElement.src = img;
    }
    if (audioElement && audio) {
        audioElement.src = audio
    }
};

export const playAssets = async (
	img?: string,
	audio?: string,
	timeout = 10000,
) => {
	const alertContainer = document.getElementById("alert-container");
	const imgElement = document.getElementById(
		"asset-image",
	) as HTMLImageElement;
	const audioElement = document.getElementById(
		"asset-audio",
	) as HTMLAudioElement;

	const imageToPlay = img ?? imgElement?.src;
	const audioToPlay = img ?? audioElement?.src;

	if (imgElement && alertContainer && imageToPlay) {
		imgElement.src = "";
		imgElement.src = imageToPlay;

		// restart animation on container

		alertContainer.style.animation = "none";
		alertContainer.offsetHeight;
		alertContainer.style.animation = "";
	}

	if (audioElement && audioToPlay) {
		audioElement.src = audioToPlay;

		// play sound
		audioElement.volume = 0.5; // TODO can load this from user data
		audioElement.currentTime = 0;
		audioElement.play().catch((error) => {
			console.log("Audio playback failed:", error);
		});

		// fully process the image/audio
		await new Promise((resolve) => setTimeout(resolve, timeout));

		if (audioToPlay) {
			audioElement.pause();
			audioElement.currentTime = 0;
		}
	}
};
