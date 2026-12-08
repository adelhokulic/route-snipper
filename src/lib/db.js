import {
	collection,
	deleteDoc,
	doc,
	getDoc,
	getDocs,
	increment,
	setDoc,
	updateDoc,
} from "firebase/firestore";
import { database } from "./firebase";

export const getAllLinks = async () => {
	const response = await getDocs(collection(database, "links"));
	return response.docs.map((link) => {
		return link.data();
	});
};

export const getLinkByCode = async (code) => {
	const response = await getDoc(doc(database, "links", code));

	if (response.exists()) {
		return response.data();
	} else {
		return null;
	}
};

export const addLink = async (link) => {
	await setDoc(doc(database, "links", link.code), link);
};

export const deleteLinkByCode = async (code) => {
	await deleteDoc(doc(database, "links", code));
};

export const addClick = async (code) => {
	await updateDoc(doc(database, "links", code), { clicks: increment(1) });
};
