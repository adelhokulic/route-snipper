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
import { promises as fs } from "fs";
import path from "path";
import { database } from "./firebase";

const filePath = path.join(process.cwd(), "data", "links.json");

export const readLinks = async () => {
	const value = await fs.readFile(filePath, "utf-8");
	if (!value.trim()) {
		return [];
	}
	return JSON.parse(value);
};

export const writeLinks = async (links) => {
	return await fs.writeFile(filePath, JSON.stringify(links, null, 2));
};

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
